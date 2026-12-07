import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Download,
  Image as ImageIcon,
  Loader2,
  Share2,
  Sparkles,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useStoreSettings } from '../../hooks/useStoreSettings'
import { descuentoPorcentaje, precioFinal } from '../../lib/pricing'
import {
  FORMATS,
  TEMPLATES,
  loadImage,
  money,
  renderPoster,
} from '../../lib/posterTemplates'

const slugify = (value) =>
  String(value || 'producto')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48)

export function ImageGenerator() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [productId, setProductId] = useState('')
  const [templateId, setTemplateId] = useState('oferta')
  const [formatId, setFormatId] = useState('post')
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [price, setPrice] = useState('')
  const [badge, setBadge] = useState('')
  const [img, setImg] = useState(null)
  const [imgState, setImgState] = useState('none')
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const canvasRef = useRef(null)
  const { settings } = useStoreSettings()

  useEffect(() => {
    let active = true

    const fetchProducts = async () => {
      const { data } = await supabase
        .from('productos')
        .select('*')
        .eq('activo', true)
        .order('nombre')

      if (!active) return
      const list = data || []
      setProducts(list)

      const initial = list.find((item) => item.imagen_url) || list[0]
      if (initial) {
        setProductId(initial.id)
        setTitle(initial.nombre || '')
        setSubtitle(initial.descripcion || '')
        setPrice(String(precioFinal(initial)))
        const descuento = descuentoPorcentaje(initial)
        setBadge(descuento > 0 ? `-${descuento}%` : '')
      }
      setLoading(false)
    }

    fetchProducts()
    return () => {
      active = false
    }
  }, [])

  const product = useMemo(
    () => products.find((item) => item.id === productId) || null,
    [products, productId]
  )

  const template = useMemo(
    () => TEMPLATES.find((item) => item.id === templateId) || TEMPLATES[0],
    [templateId]
  )

  const format = useMemo(
    () => FORMATS.find((item) => item.id === formatId) || FORMATS[0],
    [formatId]
  )

  useEffect(() => {
    let active = true

    if (!product?.imagen_url) {
      setImg(null)
      setImgState('none')
      return () => {
        active = false
      }
    }

    setImgState('loading')
    loadImage(product.imagen_url)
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
  }, [product?.imagen_url])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || loading) return undefined

    let active = true
    const draw = () => {
      if (!active) return
      renderPoster(canvas, {
        templateId,
        formatId,
        img,
        title,
        subtitle,
        price,
        badge,
        brand: settings,
      })
    }

    draw()
    if (document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => {})
    }

    return () => {
      active = false
    }
  }, [
    templateId,
    formatId,
    img,
    title,
    subtitle,
    price,
    badge,
    loading,
    settings,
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

  const filename = `promo-${slugify(title)}-${templateId}-${formatId}.png`

  const toBlob = () =>
    new Promise((resolve, reject) => {
      const canvas = canvasRef.current
      if (!canvas) {
        reject(new Error('Sin lienzo'))
        return
      }
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Sin imagen'))
      }, 'image/png')
    })

  const handleDownload = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const blob = await toBlob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setStatus({ type: 'ok', text: 'Imagen descargada en PNG.' })
    } catch {
      setStatus({ type: 'error', text: 'No se pudo descargar la imagen.' })
    } finally {
      setBusy(false)
    }
  }

  const handleShare = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const blob = await toBlob()
      const file = new File([blob], filename, { type: 'image/png' })

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: title || 'Promo de la tienda',
          text: `${title || 'Producto'} — ${money(price)}`,
        })
        setStatus({ type: 'ok', text: 'Imagen compartida.' })
        return
      }

      if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setStatus({
          type: 'info',
          text: 'Tu navegador no comparte archivos. Copié la imagen al portapapeles: pegala en WhatsApp o redes.',
        })
        return
      }

      setStatus({
        type: 'error',
        text: 'Tu navegador no permite compartir archivos. Usá "Descargar PNG".',
      })
    } catch (error) {
      if (error?.name === 'AbortError') return
      setStatus({ type: 'error', text: 'No se pudo compartir. Probá descargando la imagen.' })
    } finally {
      setBusy(false)
    }
  }

  const statusClass =
    status?.type === 'ok'
      ? 'text-emerald-600'
      : status?.type === 'error'
        ? 'text-red-600'
        : 'text-slate-600'

  return (
    <div>
      <div className="mb-6 flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 text-primary p-2.5">
          <ImageIcon size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Generador de imágenes</h1>
          <p className="text-slate-500">
            Creá placas promocionales con estilos listos para publicar y compartir.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-slate-500">
          <Loader2 className="animate-spin" size={18} />
          Cargando productos…
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-500">
          Todavía no hay productos activos para generar imágenes.
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <label className="text-sm font-semibold text-slate-800" htmlFor="promo-product">
                Producto
              </label>
              <select
                id="promo-product"
                value={productId}
                onChange={(event) => handleProductChange(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {products.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nombre} — {money(precioFinal(item))}
                    {descuentoPorcentaje(item) > 0
                      ? ` (-${descuentoPorcentaje(item)}%)`
                      : ''}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-400">
                Se usa la foto del producto. Si no tiene, se muestra un fondo de reserva.
              </p>
            </div>

            <div>
              <span className="text-sm font-semibold text-slate-800">Formato</span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {FORMATS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormatId(item.id)}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      formatId === item.id
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-sm font-medium text-slate-800">{item.label}</span>
                    <span className="block text-[11px] text-slate-400">{item.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-sm font-semibold text-slate-800">Estilo</span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {TEMPLATES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTemplateId(item.id)}
                    className={`rounded-xl border p-2 text-left transition-colors ${
                      templateId === item.id
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="block h-14 w-full rounded-lg"
                      style={{ background: item.preview }}
                    />
                    <span className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-800">{item.name}</span>
                      {templateId === item.id && <Check size={14} className="text-primary" />}
                    </span>
                    <span className="block text-[11px] text-slate-400">{item.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              <Input
                label="Título"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
                placeholder="Nombre del producto"
              />
              <Input
                label="Subtítulo"
                value={subtitle}
                onChange={(event) => setSubtitle(event.target.value)}
                maxLength={120}
                placeholder="Ej. Tela suave, talla única"
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Precio (Bs)"
                  type="number"
                  min="0"
                  step="any"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
                <Input
                  label="Etiqueta"
                  value={badge}
                  onChange={(event) => setBadge(event.target.value)}
                  maxLength={24}
                  placeholder={template.badge}
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 xl:sticky xl:top-8 xl:self-start">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">Vista previa</h2>
                <p className="text-xs text-slate-500">
                  {format.w} × {format.h} px · PNG
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                <Sparkles size={13} />
                {template.name}
              </span>
            </div>

            <div className="relative flex justify-center rounded-xl bg-slate-100 p-4">
              <canvas
                ref={canvasRef}
                className="block h-auto w-full rounded-lg shadow-lg"
                style={{ maxWidth: format.id === 'story' ? 320 : 460 }}
              />
              {imgState === 'loading' && (
                <div className="absolute inset-4 flex items-center justify-center rounded-lg bg-slate-100/70 text-slate-500">
                  <Loader2 className="animate-spin" size={22} />
                </div>
              )}
            </div>

            {imgState === 'error' && (
              <p className="mt-3 text-xs text-amber-600">
                No se pudo cargar la foto del producto; la placa usa un fondo de reserva.
              </p>
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={handleDownload}
                disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-2"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                Descargar PNG
              </Button>
              <Button
                variant="secondary"
                onClick={handleShare}
                disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-2"
              >
                <Share2 size={18} />
                Compartir
              </Button>
            </div>

            {status && <p className={`mt-3 text-sm ${statusClass}`}>{status.text}</p>}

            <p className="mt-3 text-xs text-slate-400">
              En el celular, “Compartir” abre WhatsApp, Instagram y otras apps. En escritorio,
              si el navegador no comparte archivos, la imagen se copia al portapapeles o se
              descarga.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
