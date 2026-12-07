import { useEffect, useMemo, useState } from 'react'
import { BadgePercent, Loader2, Percent, Save, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'
import {
  MAX_DESCUENTO,
  descuentoPorcentaje,
  formatPrice,
  precioBase,
  precioFinal,
} from '../../lib/pricing'

const clamp = (value) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  return Math.min(Math.max(Math.round(num), 0), MAX_DESCUENTO)
}

const isMissingColumn = (error) =>
  Boolean(
    error &&
      (error.code === 'PGRST204' ||
        error.code === '42703' ||
        /could not find the '?descuento_porcentaje'? column|column .*descuento_porcentaje.* does not exist/i.test(
          `${error.message} ${error.details}`
        ))
  )

export function Discounts() {
  const [products, setProducts] = useState([])
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [savingAll, setSavingAll] = useState(false)
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState(null)
  const [migrationMissing, setMigrationMissing] = useState(false)

  useEffect(() => {
    fetchProducts()
  }, [])

  const fetchProducts = async () => {
    const [{ data }, probe] = await Promise.all([
      supabase.from('productos').select('*').order('nombre'),
      // Sondeo para saber si la columna de descuentos ya existe.
      supabase.from('productos').select('descuento_porcentaje').limit(1),
    ])

    if (probe.error && isMissingColumn(probe.error)) {
      setMigrationMissing(true)
    }

    const list = data || []
    setProducts(list)
    setDrafts(
      Object.fromEntries(
        list.map((product) => [
          product.id,
          String(descuentoPorcentaje(product)),
        ])
      )
    )
    setLoading(false)
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return products
    return products.filter((product) =>
      `${product.nombre} ${product.categoria}`.toLowerCase().includes(term)
    )
  }, [products, search])

  const changed = useMemo(
    () =>
      products.filter(
        (product) =>
          clamp(drafts[product.id]) !== descuentoPorcentaje(product)
      ),
    [products, drafts]
  )

  const withDiscount = useMemo(
    () => products.filter((product) => descuentoPorcentaje(product) > 0).length,
    [products]
  )

  const handleDraft = (id, value) => {
    setDrafts((prev) => ({ ...prev, [id]: value }))
    setMessage(null)
  }

  const saveProduct = async (product, value) => {
    const descuento = clamp(value)
    setSavingId(product.id)
    setMessage(null)

    const { error } = await supabase
      .from('productos')
      .update({ descuento_porcentaje: descuento })
      .eq('id', product.id)

    setSavingId(null)

    if (error) {
      if (isMissingColumn(error)) {
        setMigrationMissing(true)
        setMessage({
          type: 'error',
          text: 'La columna de descuentos todavía no existe. Ejecutá la migración SQL para activarlos.',
        })
      } else {
        setMessage({ type: 'error', text: 'No se pudo guardar el descuento.' })
      }
      return false
    }

    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id
          ? { ...item, descuento_porcentaje: descuento }
          : item
      )
    )
    setDrafts((prev) => ({ ...prev, [product.id]: String(descuento) }))
    setMessage({
      type: 'ok',
      text: `Descuento de ${descuento}% guardado en "${product.nombre}".`,
    })
    return true
  }

  const saveAll = async () => {
    if (changed.length === 0) return
    setSavingAll(true)
    setMessage(null)

    let saved = 0
    for (const product of changed) {
      const ok = await saveProduct(product, drafts[product.id])
      if (!ok) break
      saved += 1
    }

    setSavingAll(false)
    if (saved === changed.length) {
      setMessage({
        type: 'ok',
        text: `Se actualizaron ${saved} producto${saved === 1 ? '' : 's'}.`,
      })
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-primary/10 text-primary p-2.5">
            <BadgePercent size={22} />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Descuentos</h1>
            <p className="text-slate-500">
              Elegí productos y aplicá un porcentaje. La tienda, el carrito y los
              catálogos muestran el precio final.
            </p>
          </div>
        </div>

        <Button
          onClick={saveAll}
          disabled={savingAll || changed.length === 0}
          className="inline-flex items-center justify-center gap-2"
        >
          {savingAll ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Save size={18} />
          )}
          Guardar cambios{changed.length > 0 ? ` (${changed.length})` : ''}
        </Button>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Productos</p>
          <p className="text-2xl font-bold text-slate-800">{products.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Con descuento</p>
          <p className="text-2xl font-bold text-slate-800">{withDiscount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Cambios sin guardar</p>
          <p className="text-2xl font-bold text-slate-800">{changed.length}</p>
        </div>
      </div>

      {(migrationMissing || message) && (
        <div
          className={`mb-5 rounded-xl border p-4 text-sm ${
            migrationMissing || message?.type !== 'ok'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {migrationMissing
            ? 'La columna de descuentos todavía no existe. Ejecutá la migración SQL para activarlos.'
            : message?.text}
          {migrationMissing && (
            <p className="mt-1 text-xs">
              Archivo: <strong>supabase-migration-v2.sql</strong>, sección 3.
            </p>
          )}
        </div>
      )}

      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar producto..."
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-slate-500">
          <Loader2 className="animate-spin" size={18} />
          Cargando productos…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-500">
          No hay productos que coincidan con la búsqueda.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-5 py-3 text-left text-sm font-medium text-slate-600">
                    Producto
                  </th>
                  <th className="px-5 py-3 text-left text-sm font-medium text-slate-600">
                    Precio
                  </th>
                  <th className="px-5 py-3 text-left text-sm font-medium text-slate-600">
                    Descuento
                  </th>
                  <th className="px-5 py-3 text-left text-sm font-medium text-slate-600">
                    Precio final
                  </th>
                  <th className="px-5 py-3 text-right text-sm font-medium text-slate-600">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((product) => {
                  const draft = drafts[product.id] ?? '0'
                  const value = clamp(draft)
                  const finalPrice = precioFinal({
                    ...product,
                    descuento_porcentaje: value,
                  })
                  const dirty =
                    value !== descuentoPorcentaje(product)

                  return (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-lg bg-slate-100">
                            {product.imagen_url ? (
                              <img
                                src={product.imagen_url}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                                -
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-slate-800">
                              {product.nombre}
                            </p>
                            <p className="text-xs capitalize text-slate-400">
                              {product.categoria}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">
                        {formatPrice(precioBase(product))}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <Percent
                              size={14}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              type="number"
                              min="0"
                              max={MAX_DESCUENTO}
                              step="1"
                              value={draft}
                              onChange={(event) =>
                                handleDraft(product.id, event.target.value)
                              }
                              className="w-24 rounded-lg border border-slate-200 py-1.5 pl-7 pr-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                          <div className="flex gap-1">
                            {[0, 10, 20, 30, 50].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  handleDraft(product.id, String(preset))
                                }
                                className={`rounded px-1.5 py-1 text-[11px] font-medium ${
                                  value === preset
                                    ? 'bg-primary text-white'
                                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                }`}
                              >
                                {preset}%
                              </button>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-primary">
                          {formatPrice(finalPrice)}
                        </p>
                        {value > 0 && (
                          <p className="text-xs text-rose-600">
                            Ahorra {formatPrice(precioBase(product) - finalPrice)}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          variant={dirty ? 'primary' : 'secondary'}
                          onClick={() => saveProduct(product, draft)}
                          disabled={savingId === product.id || !dirty}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm"
                        >
                          {savingId === product.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Save size={14} />
                          )}
                          Guardar
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
