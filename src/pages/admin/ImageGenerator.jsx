import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Code2,
  Download,
  Image as ImageIcon,
  Loader2,
  Save,
  Share2,
  Sparkles,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { FONT_OPTIONS, useStoreSettings } from '../../hooks/useStoreSettings'
import { descuentoPorcentaje, precioFinal } from '../../lib/pricing'
import {
  FORMATS,
  TEMPLATES,
  loadImage,
  money,
  renderPoster,
} from '../../lib/posterTemplates'
import {
  DEFAULT_HTML_TEMPLATE,
  HTML_TEMPLATE_KEY,
  applyTemplate,
  buildHtmlDocument,
  collectAppStyles,
  isMissingHtmlTemplateColumn,
  renderHtmlToCanvas,
  resetHtmlPosterTemplate,
  saveHtmlPosterTemplate,
} from '../../lib/htmlPoster'

const slugify = (value) =>
  String(value || 'producto')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48)

function loadSavedTemplate() {
  try {
    return localStorage.getItem(HTML_TEMPLATE_KEY) || DEFAULT_HTML_TEMPLATE
  } catch {
    return DEFAULT_HTML_TEMPLATE
  }
}

export function ImageGenerator() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState('plantilla') // plantilla | html
  const [productId, setProductId] = useState('')
  const [templateId, setTemplateId] = useState('oferta')
  const [formatId, setFormatId] = useState('post')
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [price, setPrice] = useState('')
  const [badge, setBadge] = useState('')
  const [showPrice, setShowPrice] = useState(true)
  const [showBadge, setShowBadge] = useState(true)
  const [accentOverride, setAccentOverride] = useState('')
  const [img, setImg] = useState(null)
  const [imgState, setImgState] = useState('idle')
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [htmlTemplate, setHtmlTemplate] = useState(loadSavedTemplate)
  const [appCss, setAppCss] = useState('')
  const [previewScale, setPreviewScale] = useState(0.5)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const canvasRef = useRef(null)
  const htmlPreviewRef = useRef(null)
  const previewBoxRef = useRef(null)
  const htmlHydratedRef = useRef(false)
  const { settings, loading: settingsLoading, refresh } = useStoreSettings()

  useEffect(() => {
    fetchProducts()
  }, [])

  const fetchProducts = async () => {
    const { data } = await supabase
      .from('productos')
      .select('*')
      .eq('activo', true)
      .order('nombre')

    const list = data || []
    setProducts(list)

    if (list.length > 0) {
      const initial = list.find((item) => item.imagen_url) || list[0]
      if (initial) {
        setProductId(initial.id)
        setTitle(initial.nombre || '')
        setSubtitle(initial.descripcion || '')
        setPrice(String(precioFinal(initial)))
        const descuento = descuentoPorcentaje(initial)
        setBadge(descuento > 0 ? `-${descuento}%` : '')
      }
    }

    setLoading(false)
  }

  const selectedProduct = useMemo(
    () => products.find((item) => item.id === productId) || null,
    [products, productId]
  )

  useEffect(() => {
    let active = true

    if (!selectedProduct?.imagen_url) {
      setImg(null)
      setImgState('idle')
      return
    }

    setImgState('loading')
    loadImage(selectedProduct.imagen_url)
      .then((image) => {
        if (!active) return
        setImg(image)
        setImgState('ready')
      })
      .catch(() => {
        if (!active) return
        setImg(null)
        setImgState('error')
      })

    return () => {
      active = false
    }
  }, [selectedProduct?.id, selectedProduct?.imagen_url])

  const format = FORMATS.find((item) => item.id === formatId) || FORMATS[0]
  const brand = useMemo(
    () => ({
      ...settings,
      color_acento: accentOverride || settings.color_acento,
    }),
    [settings, accentOverride]
  )

  const fontFamily = useMemo(() => {
    const font =
      FONT_OPTIONS.find((item) => item.id === settings.fuente) || FONT_OPTIONS[0]
    return font.family
  }, [settings.fuente])

  const themeCss = useMemo(() => {
    const safeColor = (value, fallback) =>
      /^#[0-9a-fA-F]{3,8}$/.test(String(value || '')) ? value : fallback
    const primary = safeColor(brand.color_primario, '#2563EB')
    const secondary = safeColor(brand.color_secundario, '#1E40AF')
    const accent = safeColor(brand.color_acento, '#2563EB')
    return `:root,body,.html-poster-root{--color-primary:${primary};--color-primary-dark:${secondary};--color-primary-light:${accent};--color-accent:${accent};--font-sans:${fontFamily};}body,.html-poster-root{font-family:${fontFamily};}`
  }, [brand.color_primario, brand.color_secundario, brand.color_acento, fontFamily])

  const fontHref = useMemo(() => {
    const name = String(settings.fuente || '').trim()
    if (!name) return ''
    return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
      name
    )}:wght@400;500;600;700;800&display=swap`
  }, [settings.fuente])

  // Cargar la plantilla guardada en Supabase (si existe) al entrar.
  useEffect(() => {
    if (settingsLoading || htmlHydratedRef.current) return
    htmlHydratedRef.current = true
    const remote =
      typeof settings.html_poster_template === 'string'
        ? settings.html_poster_template
        : ''
    if (remote.trim()) {
      setHtmlTemplate(remote)
      try {
        localStorage.setItem(HTML_TEMPLATE_KEY, remote)
      } catch {
        /* almacenamiento no disponible */
      }
    }
  }, [settingsLoading, settings.html_poster_template])

  const templateData = useMemo(
    () => ({
      title: title || 'Producto destacado',
      subtitle: subtitle || '',
      price: showPrice ? money(price) : '',
      badge: showBadge ? badge || (TEMPLATES.find((t) => t.id === templateId)?.badge ?? '') : '',
      image: selectedProduct?.imagen_url || '',
      brand: (settings.nombre_tienda || 'Tienda').toUpperCase(),
      site: String(settings.sitio_web || 'mpps.qzz.io/tienda-virtual')
        .replace(/^https?:\/\//i, '')
        .replace(/\/$/, ''),
      primary: brand.color_primario,
      secondary: brand.color_secundario,
      accent: brand.color_acento,
    }),
    [title, subtitle, price, badge, showPrice, showBadge, selectedProduct, settings, brand, templateId]
  )

  // Render plantilla canvas
  useEffect(() => {
    if (mode !== 'plantilla') return
    const canvas = canvasRef.current
    if (!canvas) return
    let active = true

    const draw = () => {
      if (!active) return
      renderPoster(canvas, {
        templateId,
        formatId,
        img,
        title: templateData.title,
        subtitle: templateData.subtitle,
        // renderPoster espera el precio sin formatear (lo formatea internamente).
        price: showPrice ? price : '',
        badge: templateData.badge,
        brand,
      })
    }

    draw()
    if (document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => {})
    }

    return () => {
      active = false
    }
  }, [mode, templateId, formatId, img, templateData, brand, loading, price, showPrice])

  // Recolectar el CSS compilado de la app para aplicarlo dentro del iframe/SVG.
  useEffect(() => {
    if (mode !== 'html') return
    const update = () => setAppCss(collectAppStyles({ force: true }))
    update()
    // Por si la hoja de estilos todavía no estaba disponible.
    if (document.fonts?.ready) {
      document.fonts.ready.then(update).catch(() => {})
    }
  }, [mode])

  // Escalar la vista previa HTML según el ancho disponible.
  useEffect(() => {
    if (mode !== 'html') return
    const node = previewBoxRef.current
    if (!node) return

    const update = () => {
      const availableWidth = node.clientWidth
      if (!availableWidth) return
      const availableHeight = Math.max(320, window.innerHeight * 0.68)
      const scale = Math.min(
        1,
        availableWidth / format.w,
        availableHeight / format.h
      )
      setPreviewScale(scale > 0 ? scale : 0.5)
    }

    update()
    let observer = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update)
      observer.observe(node)
    }
    window.addEventListener('resize', update)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [mode, format.w, format.h])

  // Render HTML preview in iframe
  useEffect(() => {
    if (mode !== 'html') return
    const iframe = htmlPreviewRef.current
    if (!iframe) return
    const html = buildHtmlDocument(
      applyTemplate(htmlTemplate, templateData),
      format.w,
      format.h,
      { styles: appCss, theme: themeCss, fontHref }
    )
    iframe.srcdoc = html
  }, [
    mode,
    htmlTemplate,
    templateData,
    format.w,
    format.h,
    appCss,
    themeCss,
    fontHref,
  ])

  const handleProductChange = (id) => {
    setProductId(id)
    const next = products.find((item) => item.id === id)
    if (!next) return
    setTitle(next.nombre || '')
    setSubtitle(next.descripcion || '')
    setPrice(String(precioFinal(next)))
    const descuento = descuentoPorcentaje(next)
    setBadge(descuento > 0 ? `-${descuento}%` : '')
    setStatus(null)
  }

  const fileName = () => {
    const base = slugify(title || selectedProduct?.nombre || 'producto')
    return `${base}-${templateId}-${formatId}.png`
  }

  const getCanvasBlob = async () => {
    const canvas = canvasRef.current
    if (!canvas) throw new Error('No se pudo generar la imagen.')

    if (mode === 'html') {
      await renderHtmlToCanvas(canvas, {
        html: htmlTemplate,
        width: format.w,
        height: format.h,
        data: templateData,
        styles: collectAppStyles({ force: true }) || appCss,
        theme: themeCss,
      })
    }

    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('No se pudo generar la imagen.'))
      }, 'image/png')
    })
  }

  const handleDownload = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const blob = await getCanvasBlob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName()
      link.click()
      URL.revokeObjectURL(url)
      setStatus({ type: 'ok', text: 'Imagen descargada.' })
    } catch (error) {
      setStatus({ type: 'error', text: error.message || 'No se pudo descargar la imagen.' })
    } finally {
      setBusy(false)
    }
  }

  const handleShare = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const blob = await getCanvasBlob()
      const file = new File([blob], fileName(), { type: 'image/png' })
      const text = `${title || selectedProduct?.nombre || 'Producto'}${showPrice && price ? ` — ${money(price)}` : ''}`

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: title || 'Producto', text })
        setStatus({ type: 'ok', text: 'Listo para compartir.' })
      } else {
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = fileName()
        link.click()
        URL.revokeObjectURL(url)
        setStatus({ type: 'ok', text: 'Tu navegador no soporta compartir. Se descargó la imagen.' })
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setStatus({ type: 'error', text: 'No se pudo compartir la imagen.' })
      }
    } finally {
      setBusy(false)
    }
  }

  const saveHtmlTemplate = async () => {
    setSavingTemplate(true)
    setStatus(null)

    try {
      localStorage.setItem(HTML_TEMPLATE_KEY, htmlTemplate)
    } catch {
      /* almacenamiento no disponible */
    }

    const { error } = await saveHtmlPosterTemplate(htmlTemplate)

    if (error) {
      setStatus({
        type: 'error',
        text: isMissingHtmlTemplateColumn(error)
          ? 'Plantilla guardada en este navegador. Para sincronizarla en todos los dispositivos, ejecutá supabase-migration-v6-html-template.sql en Supabase.'
          : `Plantilla guardada en este navegador, pero no se pudo sincronizar: ${
              error.message || 'error de conexión'
            }.`,
      })
    } else {
      if (refresh) await refresh()
      setStatus({ type: 'ok', text: 'Plantilla guardada y sincronizada.' })
    }

    setSavingTemplate(false)
  }

  const resetHtmlTemplate = async () => {
    setSavingTemplate(true)
    setStatus(null)
    setHtmlTemplate(DEFAULT_HTML_TEMPLATE)

    try {
      localStorage.removeItem(HTML_TEMPLATE_KEY)
    } catch {
      /* almacenamiento no disponible */
    }

    const { error } = await resetHtmlPosterTemplate()

    if (error && !isMissingHtmlTemplateColumn(error)) {
      setStatus({
        type: 'error',
        text: `Plantilla restablecida en este navegador, pero no se pudo sincronizar: ${
          error.message || 'error de conexión'
        }.`,
      })
    } else {
      if (!error && refresh) await refresh()
      setStatus({
        type: 'ok',
        text: isMissingHtmlTemplateColumn(error)
          ? 'Plantilla restablecida en este navegador. Ejecutá supabase-migration-v6-html-template.sql para guardarla en Supabase.'
          : 'Plantilla restablecida.',
      })
    }

    setSavingTemplate(false)
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-primary/10 text-primary p-2.5">
            <Sparkles size={22} />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Generador de imágenes</h1>
            <p className="text-slate-500">
              Crea una placa promocional con foto, precio y estilo listo para redes.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleShare} disabled={busy || loading} className="inline-flex items-center gap-2">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />}
            Compartir
          </Button>
          <Button onClick={handleDownload} disabled={busy || loading} className="inline-flex items-center gap-2">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
            Descargar PNG
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[420px_minmax(0,1fr)] gap-6 items-start">
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ImageIcon size={18} className="text-primary" />
              <h2 className="font-semibold text-slate-800">Producto</h2>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500">Cargando productos...</p>
            ) : products.length === 0 ? (
              <p className="text-sm text-slate-500">No hay productos activos para generar imágenes.</p>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Elegí un producto</label>
                <select
                  value={productId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                >
                  {products.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nombre} — {money(precioFinal(item))}
                      {descuentoPorcentaje(item) > 0 ? ` (-${descuentoPorcentaje(item)}%)` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Input label="Título" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nombre del producto" maxLength={60} />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Subtítulo (opcional)</label>
              <textarea
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                rows={2}
                maxLength={90}
                placeholder="Ej. Nuevo ingreso, talles S a XL, edición limitada..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input label="Precio (Bs)" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
              <Input label="Etiqueta" value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="OFERTA" maxLength={24} />
            </div>

            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
                Mostrar precio
              </label>
              <label className="inline-flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={showBadge} onChange={(e) => setShowBadge(e.target.checked)} />
                Mostrar etiqueta
              </label>
            </div>

            {imgState === 'error' && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                No se pudo cargar la foto del producto. La imagen se generará sin foto.
              </p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-semibold text-slate-800">Modo</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('plantilla')}
                className={`rounded-lg px-3 py-2 text-sm font-medium border ${mode === 'plantilla' ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
              >
                Plantillas
              </button>
              <button
                type="button"
                onClick={() => setMode('html')}
                className={`rounded-lg px-3 py-2 text-sm font-medium border inline-flex items-center justify-center gap-2 ${mode === 'html' ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
              >
                <Code2 size={15} /> HTML avanzado
              </button>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">Formato</p>
              <div className="grid grid-cols-2 gap-2">
                {FORMATS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormatId(item.id)}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${formatId === item.id ? 'border-primary bg-primary/5 text-primary' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  >
                    <span className="block text-sm font-medium">{item.label}</span>
                    <span className="block text-xs opacity-70">{item.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            {mode === 'plantilla' ? (
              <>

                <div>
                  <p className="text-sm font-medium text-slate-700 mb-2">Plantilla</p>
                  <div className="grid grid-cols-2 gap-2">
                    {TEMPLATES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTemplateId(item.id)}
                        className={`relative rounded-lg border p-2 text-left transition-all ${templateId === item.id ? 'border-primary ring-2 ring-primary/20' : 'border-slate-200 hover:border-slate-300'}`}
                      >
                        <div className="h-14 rounded-md mb-2" style={{ background: item.preview }} />
                        <span className="block text-sm font-medium text-slate-800">{item.name}</span>
                        <span className="block text-[11px] text-slate-500">{item.desc}</span>
                        {templateId === item.id && (
                          <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center">
                            <Check size={12} />
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Color de acento (opcional)</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={accentOverride || settings.color_acento || '#2563EB'} onChange={(e) => setAccentOverride(e.target.value)} className="h-10 w-12 rounded border border-slate-200 bg-white p-1" />
                    <input type="text" value={accentOverride} onChange={(e) => setAccentOverride(e.target.value)} placeholder={settings.color_acento || '#2563EB'} className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono" />
                    {accentOverride && (
                      <button type="button" onClick={() => setAccentOverride('')} className="text-sm text-slate-500 hover:text-slate-700">Usar el de la tienda</button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Editá el HTML de la plantilla. Placeholders: <code>{'{{title}}'}</code>, <code>{'{{subtitle}}'}</code>, <code>{'{{price}}'}</code>, <code>{'{{badge}}'}</code>, <code>{'{{image}}'}</code>, <code>{'{{brand}}'}</code>, <code>{'{{site}}'}</code>, <code>{'{{primary}}'}</code>, <code>{'{{secondary}}'}</code>, <code>{'{{accent}}'}</code>.
                </p>
                <textarea
                  value={htmlTemplate}
                  onChange={(e) => setHtmlTemplate(e.target.value)}
                  rows={16}
                  spellCheck={false}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs leading-5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={saveHtmlTemplate}
                    disabled={savingTemplate}
                    className="inline-flex items-center gap-2"
                  >
                    {savingTemplate ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Save size={15} />
                    )}
                    {savingTemplate ? 'Guardando...' : 'Guardar plantilla'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={resetHtmlTemplate}
                    disabled={savingTemplate}
                  >
                    Restablecer
                  </Button>
                </div>
                <p className="text-[11px] text-slate-400">
                  La plantilla se guarda en Supabase (se sincroniza en todos los
                  dispositivos) y también en este navegador como respaldo. Podés
                  usar clases de Tailwind que ya existan en la app; para máxima
                  compatibilidad al exportar, usá estilos inline.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-semibold text-slate-800">Vista previa</h2>
                <p className="text-xs text-slate-500">{format.label} · {format.w} × {format.h} px</p>
              </div>
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded-md">PNG</span>
            </div>

            <div className="rounded-xl bg-slate-100 p-3 sm:p-5">
              <div
                ref={previewBoxRef}
                className="flex w-full items-center justify-center overflow-auto"
              >
                {mode === 'html' ? (
                  <div
                    className="bg-white shadow-lg overflow-hidden"
                    style={{
                      width: format.w * previewScale,
                      height: format.h * previewScale,
                    }}
                  >
                    <iframe
                      ref={htmlPreviewRef}
                      title="Vista previa HTML"
                      style={{
                        width: format.w,
                        height: format.h,
                        transform: `scale(${previewScale})`,
                        transformOrigin: 'top left',
                        border: 0,
                        display: 'block',
                      }}
                    />
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    className="bg-white shadow-lg"
                    style={{
                      width: 'auto',
                      height: 'auto',
                      maxWidth: '100%',
                      maxHeight: '72vh',
                    }}
                  />
                )}
              </div>
            </div>

            {/* Canvas oculto usado para exportar en modo HTML */}
            {mode === 'html' && <canvas ref={canvasRef} className="hidden" />}

            {status && (
              <p className={`mt-4 text-sm ${status.type === 'ok' ? 'text-emerald-600' : 'text-red-600'}`}>
                {status.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
