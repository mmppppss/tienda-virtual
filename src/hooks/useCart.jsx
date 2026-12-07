import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { precioFinal, stockDisponible } from '../lib/pricing'

const CartContext = createContext()

function readSavedCart() {
  try {
    const saved = localStorage.getItem('cart')
    const parsed = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function normalizeItem(product) {
  return {
    id: product.id,
    nombre: product.nombre,
    precio: Number(product.precio) || 0,
    descuento_porcentaje: Number(product.descuento_porcentaje) || 0,
    imagen_url: product.imagen_url || null,
    categoria: product.categoria || null,
    stock: stockDisponible(product),
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readSavedCart)
  const itemsRef = useRef(items)

  useEffect(() => {
    itemsRef.current = items
    localStorage.setItem('cart', JSON.stringify(items))
  }, [items])

  const commit = useCallback((next) => {
    itemsRef.current = next
    setItems(next)
  }, [])

  const addItem = useCallback(
    (product) => {
      const stock = stockDisponible(product)
      if (stock <= 0) {
        return { ok: false, reason: 'sin-stock' }
      }

      const current = itemsRef.current
      const existing = current.find((item) => item.id === product.id)
      const inCart = existing?.cantidad ?? 0

      if (inCart >= stock) {
        return { ok: false, reason: 'limite' }
      }

      const base = normalizeItem(product)
      const next = existing
        ? current.map((item) =>
            item.id === product.id
              ? {
                  ...item,
                  ...base,
                  cantidad: Math.min(item.cantidad + 1, stock),
                }
              : item
          )
        : [...current, { ...base, cantidad: 1 }]

      commit(next)
      return { ok: true }
    },
    [commit]
  )

  const removeItem = useCallback(
    (productId) => {
      commit(itemsRef.current.filter((item) => item.id !== productId))
    },
    [commit]
  )

  const updateQuantity = useCallback(
    (productId, cantidad) => {
      if (cantidad <= 0) {
        removeItem(productId)
        return
      }

      const current = itemsRef.current
      const next = current.map((item) => {
        if (item.id !== productId) return item

        const max = stockDisponible(item)
        const requested = Math.floor(Number(cantidad) || 0)
        const quantity = max > 0 ? Math.min(Math.max(requested, 1), max) : item.cantidad

        return { ...item, cantidad: quantity }
      })

      commit(next)
    },
    [commit, removeItem]
  )

  const getQuantity = useCallback(
    (productId) =>
      itemsRef.current.find((item) => item.id === productId)?.cantidad ?? 0,
    []
  )

  const clearCart = useCallback(() => commit([]), [commit])

  const total = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + precioFinal(item) * item.cantidad,
        0
      ),
    [items]
  )

  const savings = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum +
          (Number(item.precio) || 0) * item.cantidad -
          precioFinal(item) * item.cantidad,
        0
      ),
    [items]
  )

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.cantidad, 0),
    [items]
  )

  const value = useMemo(
    () => ({
      items,
      addItem,
      removeItem,
      updateQuantity,
      getQuantity,
      clearCart,
      total,
      savings,
      totalItems,
    }),
    [
      items,
      addItem,
      removeItem,
      updateQuantity,
      getQuantity,
      clearCart,
      total,
      savings,
      totalItems,
    ]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
