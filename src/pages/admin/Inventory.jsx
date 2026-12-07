import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Boxes,
  Minus,
  PackageX,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'

const LOW_STOCK = 5

export function Inventory() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('todos')
  const [stockFilter, setStockFilter] = useState('todos')
  const [savingId, setSavingId] = useState(null)
  const [deleteModal, setDeleteModal] = useState({ open: false, product: null })
  const [stockModal, setStockModal] = useState({
    open: false,
    product: null,
    amount: '',
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [{ data: productData }, { data: categoryData }] = await Promise.all([
      supabase.from('productos').select('*').order('nombre'),
      supabase.from('categorias').select('*').order('nombre'),
    ])

    setProducts(productData || [])
    setCategories(categoryData || [])
    setLoading(false)
  }

  const stats = useMemo(() => {
    const totalUnits = products.reduce((sum, p) => sum + (p.stock || 0), 0)
    const low = products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length
    const out = products.filter((p) => p.stock <= 0).length
    const value = products.reduce(
      (sum, p) => sum + Number(p.precio || 0) * (p.stock || 0),
      0
    )

    return { totalUnits, low, out, value }
  }, [products])

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase()

    return products.filter((product) => {
      if (
        term &&
        !`${product.nombre} ${product.categoria}`.toLowerCase().includes(term)
      ) {
        return false
      }
      if (category !== 'todos' && product.categoria !== category) return false
      if (stockFilter === 'disponible' && product.stock <= LOW_STOCK) return false
      if (
        stockFilter === 'bajo' &&
        !(product.stock > 0 && product.stock <= LOW_STOCK)
      ) {
        return false
      }
      if (stockFilter === 'agotado' && product.stock > 0) return false

      return true
    })
  }, [products, search, category, stockFilter])

  const updateStock = async (product, nextStock) => {
    const stock = Math.max(0, Math.floor(Number(nextStock) || 0))
    if (stock === product.stock) return true

    setSavingId(product.id)
    const { error } = await supabase
      .from('productos')
      .update({ stock })
      .eq('id', product.id)
    setSavingId(null)

    if (error) {
      window.alert('No se pudo actualizar el stock. Intenta de nuevo.')
      return false
    }

    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock } : p))
    )
    return true
  }

  const handleDelete = async () => {
    if (!deleteModal.product) return

    const { error } = await supabase
      .from('productos')
      .delete()
      .eq('id', deleteModal.product.id)

    if (error) {
      window.alert('No se pudo eliminar el producto.')
      return
    }

    setProducts((prev) => prev.filter((p) => p.id !== deleteModal.product.id))
    setDeleteModal({ open: false, product: null })
  }

  const handleStockSave = async () => {
    if (!stockModal.product) return

    const saved = await updateStock(stockModal.product, stockModal.amount)
    if (saved) {
      setStockModal({ open: false, product: null, amount: '' })
    }
  }

  const openStockModal = (product) => {
    setStockModal({
      open: true,
      product,
      amount: String(product.stock ?? 0),
    })
  }

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: 'BOB',
    }).format(price || 0)
  }

  const getStatus = (product) => {
    if (product.stock <= 0) {
      return { label: 'Agotado', className: 'bg-red-50 text-error' }
    }
    if (product.stock <= LOW_STOCK) {
      return { label: 'Stock bajo', className: 'bg-amber-50 text-amber-600' }
    }
    return { label: 'Disponible', className: 'bg-emerald-50 text-emerald-600' }
  }

  const stockFilters = [
    { key: 'todos', label: 'Todos', count: products.length },
    {
      key: 'disponible',
      label: 'Disponibles',
      count: products.filter((p) => p.stock > LOW_STOCK).length,
    },
    { key: 'bajo', label: 'Stock bajo', count: stats.low },
    { key: 'agotado', label: 'Agotados', count: stats.out },
  ]

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Inventario</h1>
          <p className="text-sm text-slate-500 mt-1">
            Controla el stock de tus productos y agrega nuevos artículos.
          </p>
        </div>
        <Link
          to="/admin/productos/nuevo"
          className="bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-dark transition-colors flex items-center justify-center gap-2"
        >
          <Plus size={18} />
          Agregar producto
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center">
            <Boxes size={22} className="text-primary" />
          </div>
          <div>
            <p className="text-sm text-slate-500">Productos</p>
            <p className="text-2xl font-bold text-slate-800">{products.length}</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 bg-emerald-50 rounded-xl flex items-center justify-center">
            <Boxes size={22} className="text-emerald-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500">Unidades en stock</p>
            <p className="text-2xl font-bold text-slate-800">{stats.totalUnits}</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 bg-amber-50 rounded-xl flex items-center justify-center">
            <AlertTriangle size={22} className="text-amber-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500">Stock bajo</p>
            <p className="text-2xl font-bold text-slate-800">{stats.low}</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 bg-slate-100 rounded-xl flex items-center justify-center">
            <PackageX size={22} className="text-slate-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500">Valor del inventario</p>
            <p className="text-lg font-bold text-slate-800">{formatPrice(stats.value)}</p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto..."
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            <option value="todos">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.nombre}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2">
            {stockFilters.map((filter) => (
              <button
                key={filter.key}
                onClick={() => setStockFilter(filter.key)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  stockFilter === filter.key
                    ? 'bg-primary text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {filter.label}
                <span
                  className={`ml-2 text-xs ${
                    stockFilter === filter.key ? 'text-white/80' : 'text-slate-400'
                  }`}
                >
                  {filter.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Cargando...</div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-600">Producto</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-600">Categoría</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-600">Precio</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-600">Stock</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-600">Estado</th>
                  <th className="text-right px-6 py-3 text-sm font-medium text-slate-600">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredProducts.map((product) => {
                  const status = getStatus(product)

                  return (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-slate-100 rounded-lg overflow-hidden flex-shrink-0">
                            {product.imagen_url ? (
                              <img
                                src={product.imagen_url}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                                -
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-slate-800">{product.nombre}</p>
                              {!product.activo && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-medium uppercase tracking-wide">
                                  Inactivo
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {product.stock <= 0
                                ? 'Sin unidades disponibles'
                                : `${product.stock} unidad${product.stock === 1 ? '' : 'es'} en stock`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600 capitalize">
                        {categories.find((c) => c.slug === product.categoria)?.nombre ||
                          product.categoria}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-slate-800">
                        {formatPrice(product.precio)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => updateStock(product, product.stock - 1)}
                            disabled={product.stock <= 0 || savingId === product.id}
                            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            title="Quitar una unidad"
                          >
                            <Minus size={14} />
                          </button>
                          <button
                            onClick={() => openStockModal(product)}
                            className="min-w-[48px] h-8 px-2 rounded-lg bg-slate-50 text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
                            title="Ajustar stock"
                          >
                            {savingId === product.id ? '...' : product.stock}
                          </button>
                          <button
                            onClick={() => updateStock(product, product.stock + 1)}
                            disabled={savingId === product.id}
                            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            title="Agregar una unidad"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/admin/productos/${product.id}/editar`}
                            className="p-2 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-lg transition-colors"
                            title="Editar producto"
                          >
                            <Pencil size={16} />
                          </Link>
                          <button
                            onClick={() => setDeleteModal({ open: true, product })}
                            className="p-2 text-slate-500 hover:text-error hover:bg-red-50 rounded-lg transition-colors"
                            title="Eliminar producto"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {filteredProducts.length === 0 && (
            <div className="text-center py-12 px-4">
              <p className="text-slate-500">
                {products.length === 0
                  ? 'Todavía no hay productos en el inventario.'
                  : 'No hay productos que coincidan con los filtros.'}
              </p>
              {products.length === 0 && (
                <Link
                  to="/admin/productos/nuevo"
                  className="inline-flex items-center gap-2 mt-4 bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-dark transition-colors"
                >
                  <Plus size={18} />
                  Agregar el primero
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={stockModal.open}
        onClose={() => setStockModal({ open: false, product: null, amount: '' })}
        title="Ajustar stock"
      >
        <p className="text-slate-600 mb-4">
          Producto: <strong>{stockModal.product?.nombre}</strong>
        </p>
        <Input
          label="Nuevo stock"
          type="number"
          min="0"
          value={stockModal.amount}
          onChange={(e) =>
            setStockModal((prev) => ({ ...prev, amount: e.target.value }))
          }
        />
        <div className="flex gap-3 justify-end mt-6">
          <Button
            variant="secondary"
            onClick={() => setStockModal({ open: false, product: null, amount: '' })}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleStockSave}
            disabled={savingId === stockModal.product?.id || stockModal.amount === ''}
          >
            {savingId === stockModal.product?.id ? 'Guardando...' : 'Guardar stock'}
          </Button>
        </div>
      </Modal>

      <Modal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, product: null })}
        title="Eliminar producto"
      >
        <p className="text-slate-600 mb-6">
          ¿Estás seguro de eliminar <strong>{deleteModal.product?.nombre}</strong>? Esta
          acción no se puede deshacer.
        </p>
        <div className="flex gap-3 justify-end">
          <Button
            variant="secondary"
            onClick={() => setDeleteModal({ open: false, product: null })}
          >
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleDelete}>
            Eliminar
          </Button>
        </div>
      </Modal>
    </div>
  )
}
