import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  FileDown,
  ImageOff,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Input } from '../../components/ui/Input'
import { useStoreSettings } from '../../hooks/useStoreSettings'
import {
  descuentoPorcentaje,
  formatPrice,
  precioBase,
  precioFinal,
} from '../../lib/pricing'

const PER_PAGE_OPTIONS = [4, 6, 8, 9, 12]

const ACCENTS = [
  { name: 'Azul', value: '#2563eb' },
  { name: 'Esmeralda', value: '#059669' },
  { name: 'Ámbar', value: '#d97706' },
  { name: 'Rosa', value: '#e11d48' },
  { name: 'Grafito', value: '#334155' },
]

const formatDate = () =>
  new Intl.DateTimeFormat('es-BO', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

function Toggle({ label, description, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start justify-between gap-3 text-left"
    >
      <span>
        <span className="block text-sm font-medium text-slate-700">{label}</span>
        {description && (
          <span className="block text-xs text-slate-400 mt-0.5">{description}</span>
        )}
      </span>
      <span
        className={`mt-0.5 relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-primary' : 'bg-slate-200'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  )
}

function CatalogCover({ config, count, brandName }) {
  const year = new Date().getFullYear()
  const initial = brandName.trim().charAt(0).toUpperCase() || 'T'

  return (
    <section className="catalog-sheet catalog-sheet--cover">
      <div className="catalog-cover">
        <div className="catalog-cover-orb" aria-hidden="true" />

        <div className="catalog-cover-top">
          <div className="catalog-brand">
            <span className="catalog-brand-mark">{initial}</span>
            <span className="catalog-brand-name">{brandName}</span>
          </div>
          <span className="catalog-cover-tag">Catálogo {year}</span>
        </div>

        <div className="catalog-cover-main">
          <p className="catalog-cover-eyebrow">Colección {year}</p>
          <h2 className="catalog-cover-title">{config.title}</h2>
          {config.subtitle && (
            <p className="catalog-cover-subtitle">{config.subtitle}</p>
          )}
        </div>

        <div className="catalog-cover-footer">
          <div>
            <span className="catalog-cover-stat">{count}</span>
            <span>productos</span>
          </div>
          <div>Precios en Bs (BOB)</div>
          <div>{formatDate()}</div>
        </div>
      </div>
    </section>
  )
}

function CatalogPage({
  products,
  pageNumber,
  totalPages,
  config,
  categoryOptions,
  brandName,
}) {
  const year = new Date().getFullYear()
  const initial = brandName.trim().charAt(0).toUpperCase() || 'T'

  return (
    <section className="catalog-sheet catalog-sheet--page">
      <header className="catalog-header">
        <div className="catalog-brand catalog-brand--ink">
          <span className="catalog-brand-mark">{initial}</span>
          <span className="catalog-brand-name">{brandName}</span>
        </div>
        <span className="catalog-header-title">{config.title}</span>
      </header>

      <div className="catalog-rule" />

      <div
        className="catalog-grid"
        style={{ gridTemplateColumns: `repeat(${config.columns || 2}, minmax(0, 1fr))` }}
      >
        {products.map((product) => {
          const category =
            categoryOptions.find((c) => c.slug === product.categoria)?.nombre ||
            product.categoria
          const discount = descuentoPorcentaje(product)
          const finalPrice = precioFinal(product)

          return (
            <article key={product.id} className="catalog-item">
              <div className="catalog-item-media">
                <div className="catalog-item-placeholder">
                  {product.nombre?.trim().charAt(0).toUpperCase() || '?'}
                </div>
                {product.imagen_url && (
                  <img
                    src={product.imagen_url}
                    alt={product.nombre}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                )}
                {discount > 0 && (
                  <span className="catalog-item-off">-{discount}%</span>
                )}
              </div>

              <div className="catalog-item-body">
                <span className="catalog-item-cat">{category}</span>
                <h3 className="catalog-item-name">{product.nombre}</h3>
                {config.showDescriptions && product.descripcion && (
                  <p className="catalog-item-desc">{product.descripcion}</p>
                )}
                {config.showPrices && (
                  <p className="catalog-item-price">
                    {formatPrice(finalPrice)}
                    {discount > 0 && (
                      <span className="catalog-item-price-old">
                        {formatPrice(precioBase(product))}
                      </span>
                    )}
                  </p>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <footer className="catalog-footer">
        <span>{brandName} · Catálogo {year}</span>
        <span>
          Página {pageNumber} de {totalPages}
        </span>
      </footer>
    </section>
  )
}

export function CatalogGenerator() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [printing, setPrinting] = useState(false)
  const [selectedCategories, setSelectedCategories] = useState(null)
  const { settings } = useStoreSettings()
  const accentTouched = useRef(false)
  const brandName = settings.nombre_tienda || 'Tienda'
  const [config, setConfig] = useState({
    title: 'Catálogo de productos',
    subtitle: 'Una selección de lo mejor de nuestra tienda',
    showCover: true,
    showPrices: true,
    showDescriptions: false,
    includeOutOfStock: false,
    includeInactive: false,
    accent: ACCENTS[0].value,
    perPage: 6,
    columns: 2,
  })

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (accentTouched.current) return
    setConfig((prev) => ({
      ...prev,
      accent: (settings.color_acento || ACCENTS[0].value).toLowerCase(),
    }))
  }, [settings.color_acento])

  const fetchData = async () => {
    const [{ data: productData }, { data: categoryData }] = await Promise.all([
      supabase.from('productos').select('*').order('nombre'),
      supabase.from('categorias').select('*').order('nombre'),
    ])

    setProducts(productData || [])
    setCategories(categoryData || [])
    setLoading(false)
  }

  const categoryOptions = useMemo(() => {
    const unique = new Map()
    categories.forEach((category) => unique.set(category.slug, category))
    products.forEach((product) => {
      if (product.categoria && !unique.has(product.categoria)) {
        unique.set(product.categoria, {
          id: product.categoria,
          nombre: product.categoria,
          slug: product.categoria,
        })
      }
    })
    return Array.from(unique.values())
  }, [categories, products])

  const allSlugs = useMemo(
    () => categoryOptions.map((category) => category.slug),
    [categoryOptions]
  )
  const activeCategories =
    selectedCategories === null ? allSlugs : selectedCategories
  const allSelected =
    allSlugs.length > 0 && activeCategories.length === allSlugs.length

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (!config.includeInactive && !product.activo) return false
      if (!config.includeOutOfStock && (product.stock ?? 0) <= 0) return false
      if (
        allSlugs.length > 0 &&
        !activeCategories.includes(product.categoria)
      ) {
        return false
      }
      return true
    })
  }, [
    products,
    config.includeInactive,
    config.includeOutOfStock,
    allSlugs.length,
    activeCategories,
  ])

  const perPage = PER_PAGE_OPTIONS.includes(Number(config.perPage))
    ? Number(config.perPage)
    : 6

  const pages = useMemo(() => {
    const chunks = []
    for (let i = 0; i < filteredProducts.length; i += perPage) {
      chunks.push(filteredProducts.slice(i, i + perPage))
    }
    return chunks
  }, [filteredProducts, perPage])

  const totalPages = pages.length + (config.showCover ? 1 : 0)

  const updateConfig = (key, value) => {
    if (key === 'accent') accentTouched.current = true
    setConfig((prev) => ({ ...prev, [key]: value }))
  }

  const toggleCategory = (slug) => {
    setSelectedCategories((prev) => {
      const base = prev === null ? allSlugs : prev
      return base.includes(slug)
        ? base.filter((item) => item !== slug)
        : [...base, slug]
    })
  }

  const toggleAllCategories = () => {
    setSelectedCategories(allSelected ? [] : [...allSlugs])
  }

  const handlePrint = async () => {
    if (filteredProducts.length === 0 || printing) return

    setPrinting(true)
    try {
      const images = Array.from(
        document.querySelectorAll('.catalog-scroll img')
      )
      const allLoaded = Promise.all(
        images.map((image) => {
          if (image.complete) return Promise.resolve()
          return new Promise((resolve) => {
            image.addEventListener('load', resolve, { once: true })
            image.addEventListener('error', resolve, { once: true })
          })
        })
      )
      await Promise.race([
        allLoaded,
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ])

      const previousTitle = document.title
      document.title = config.title
        ? `${config.title} - ${brandName}`
        : `Catálogo - ${brandName}`
      window.print()
      document.title = previousTitle
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div>
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Catálogo PDF</h1>
          <p className="text-sm text-slate-500 mt-1">
            Genera un catálogo con tus productos usando la plantilla de la tienda.
          </p>
        </div>
        <button
          onClick={handlePrint}
          disabled={loading || printing || filteredProducts.length === 0}
          className="bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-dark transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FileDown size={18} />
          {printing ? 'Preparando PDF...' : 'Generar PDF'}
        </button>
      </div>

      <div className="grid grid-cols-1 2xl:grid-cols-[340px_minmax(0,1fr)] gap-6 items-start">
        <aside className="no-print space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={18} className="text-primary" />
              <h2 className="font-semibold text-slate-800">Diseño</h2>
            </div>

            <Input
              label="Título"
              value={config.title}
              onChange={(e) => updateConfig('title', e.target.value)}
            />
            <Input
              label="Subtítulo"
              value={config.subtitle}
              onChange={(e) => updateConfig('subtitle', e.target.value)}
            />

            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">
                Color de acento
              </p>
              <div className="flex items-center gap-2">
                {ACCENTS.map((accent) => (
                  <button
                    key={accent.value}
                    type="button"
                    onClick={() => updateConfig('accent', accent.value)}
                    aria-label={accent.name}
                    title={accent.name}
                    className={`w-8 h-8 rounded-full transition-transform hover:scale-105 ${
                      config.accent === accent.value
                        ? 'ring-2 ring-offset-2 ring-slate-400'
                        : ''
                    }`}
                    style={{ backgroundColor: accent.value }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-primary" />
              <h2 className="font-semibold text-slate-800">Contenido</h2>
            </div>

            <Toggle
              label="Portada"
              description="Página inicial con el nombre del catálogo."
              checked={config.showCover}
              onChange={(value) => updateConfig('showCover', value)}
            />
            <Toggle
              label="Mostrar precios"
              checked={config.showPrices}
              onChange={(value) => updateConfig('showPrices', value)}
            />
            <Toggle
              label="Mostrar descripciones"
              checked={config.showDescriptions}
              onChange={(value) => updateConfig('showDescriptions', value)}
            />
            <Toggle
              label="Incluir agotados"
              description="Productos sin stock disponible."
              checked={config.includeOutOfStock}
              onChange={(value) => updateConfig('includeOutOfStock', value)}
            />
            <Toggle
              label="Incluir inactivos"
              description="Productos ocultos de la tienda."
              checked={config.includeInactive}
              onChange={(value) => updateConfig('includeInactive', value)}
            />

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Productos por página
                </label>
                <select
                  value={config.perPage}
                  onChange={(e) => updateConfig('perPage', Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                >
                  {PER_PAGE_OPTIONS.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Columnas
                </label>
                <select
                  value={config.columns}
                  onChange={(e) => updateConfig('columns', Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                >
                  <option value={2}>2 columnas</option>
                  <option value={3}>3 columnas</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-slate-800">Categorías</h2>
              <span className="text-xs text-slate-400">
                {activeCategories.length} de {allSlugs.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleAllCategories}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  allSelected
                    ? 'bg-primary text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {allSelected && <Check size={13} />}
                Todas
              </button>

              {categoryOptions.map((category) => {
                const active = activeCategories.includes(category.slug)
                return (
                  <button
                    key={category.slug}
                    type="button"
                    onClick={() => toggleCategory(category.slug)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
                      active
                        ? 'bg-primary/10 text-primary'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    {active && <Check size={13} />}
                    {category.nombre}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs text-blue-900 leading-relaxed">
            <p className="font-semibold mb-1">¿Cómo guardar el PDF?</p>
            <p>
              Al generar el catálogo se abre el diálogo de impresión. Elige{' '}
              <strong>“Guardar como PDF”</strong> como destino y desactiva los
              márgenes para mantener el diseño a sangre.
            </p>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <BookOpen size={16} />
              Vista previa A4
            </div>
            <span className="text-xs text-slate-400">
              {filteredProducts.length} productos · {totalPages} página
              {totalPages === 1 ? '' : 's'}
            </span>
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white py-20 text-center text-slate-500">
              Cargando productos...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
                <ImageOff size={22} />
              </div>
              <p className="font-medium text-slate-700">
                No hay productos para el catálogo
              </p>
              <p className="text-sm text-slate-500 mt-1">
                Revisa las categorías seleccionadas o incluye productos agotados e
                inactivos.
              </p>
            </div>
          ) : (
            <div
              className="catalog-scroll"
              style={{ '--cat-accent': config.accent }}
            >
              {config.showCover && (
                <CatalogCover
                  config={config}
                  count={filteredProducts.length}
                  brandName={brandName}
                />
              )}

              {pages.map((page, index) => (
                <CatalogPage
                  key={index}
                  products={page}
                  pageNumber={index + 1}
                  totalPages={pages.length}
                  config={config}
                  categoryOptions={categoryOptions}
                  brandName={brandName}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
