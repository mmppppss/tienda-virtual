import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, ShoppingBag } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useCart } from '../hooks/useCart'
import { useSEO, productJsonLd } from '../hooks/useSEO'
import { useStoreSettings } from '../hooks/useStoreSettings'
import {
  descuentoPorcentaje,
  formatPrice,
  precioBase,
  precioFinal,
  stockDisponible,
} from '../lib/pricing'

export function ProductDetail() {
  const { id } = useParams()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const { items, addItem } = useCart()
  const { settings } = useStoreSettings()

  useEffect(() => {
    fetchProduct()
  }, [id])

  const fetchProduct = async () => {
    const { data } = await supabase
      .from('productos')
      .select('*')
      .eq('id', id)
      .single()

    setProduct(data)
    setLoading(false)
  }

  useSEO({
    title: product
      ? `${product.nombre} · ${settings.nombre_tienda}`
      : `Producto · ${settings.nombre_tienda}`,
    description: product?.descripcion || settings.descripcion,
    image: product?.imagen_url,
    path: product ? `producto/${product.id}` : 'productos',
    type: 'product',
    jsonLd: product ? productJsonLd(product, settings.nombre_tienda) : null,
  })

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center text-slate-500">Cargando...</div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center text-slate-500">Producto no encontrado</div>
      </div>
    )
  }

  const stock = stockDisponible(product)
  const inCart = items.find((item) => item.id === product.id)?.cantidad ?? 0
  const descuento = descuentoPorcentaje(product)
  const finalPrice = precioFinal(product)
  const basePrice = precioBase(product)
  const maxed = stock > 0 && inCart >= stock
  const outOfStock = stock <= 0
  const disabled = outOfStock || maxed

  const handleAdd = () => {
    const result = addItem(product)
    if (result.ok) {
      setNotice('Agregado al carrito')
    } else if (result.reason === 'sin-stock') {
      setNotice('Sin stock disponible')
    } else {
      setNotice('Ya tenés el máximo disponible en el carrito')
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Link
        to="/productos"
        className="inline-block mb-6 text-sm text-slate-500 hover:text-primary"
      >
        ← Seguir comprando
      </Link>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="relative aspect-square bg-slate-100 rounded-xl overflow-hidden">
          {product.imagen_url ? (
            <img
              src={product.imagen_url}
              alt={product.nombre}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              Sin imagen
            </div>
          )}

          <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
            {descuento > 0 && (
              <span className="bg-rose-600 text-white text-sm font-bold px-3 py-1 rounded-full">
                -{descuento}% de descuento
              </span>
            )}
            {outOfStock && (
              <span className="bg-slate-900/85 text-white text-sm font-semibold px-3 py-1 rounded-full">
                Sin stock
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col">
          <span className="text-sm text-slate-500 capitalize">{product.categoria}</span>
          <h1 className="text-3xl font-bold text-slate-800 mt-2">{product.nombre}</h1>

          <div className="mt-4 flex items-baseline gap-3 flex-wrap">
            <p className="text-3xl font-semibold text-primary">{formatPrice(finalPrice)}</p>
            {descuento > 0 && (
              <p className="text-lg text-slate-400 line-through">
                {formatPrice(basePrice)}
              </p>
            )}
          </div>

          <p className="text-slate-600 mt-6 leading-relaxed">{product.descripcion}</p>

          <div className="mt-8">
            <p className="text-sm text-slate-500">
              {outOfStock ? (
                <span className="font-semibold text-rose-600">Sin stock</span>
              ) : (
                <>
                  Stock disponible:{' '}
                  <span className="font-medium text-slate-700">{stock}</span>
                  {inCart > 0 && (
                    <span className="text-slate-400"> · en tu carrito: {inCart}</span>
                  )}
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={disabled}
            className={`mt-8 py-3 px-6 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
              disabled
                ? 'bg-slate-300 text-white cursor-not-allowed'
                : 'bg-primary text-white hover:bg-primary-dark'
            }`}
          >
            {maxed ? <Check size={20} /> : <ShoppingBag size={20} />}
            {outOfStock
              ? 'Sin stock'
              : maxed
                ? 'Máximo en el carrito'
                : 'Agregar al carrito'}
          </button>

          {notice && (
            <p
              className={`mt-3 text-sm ${
                notice.startsWith('Agregado') ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {notice}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
