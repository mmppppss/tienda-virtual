import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  MapPin,
  Palette,
  Save,
  Store,
  Truck,
  Upload,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { LocationMap } from '../../components/ui/LocationMap'
import {
  DEFAULT_STORE_SETTINGS,
  FONT_OPTIONS,
  useStoreSettings,
} from '../../hooks/useStoreSettings'
import { uploadProductImage, validateImageFile } from '../../lib/storage'

const OPTIONAL_COLUMNS = [
  'fuente',
  'costo_envio',
  'recojo_activo',
  'recojo_direccion',
  'recojo_lat',
  'recojo_lng',
]

const toNumberOrNull = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function ColorField({ label, value, onChange }) {
  const safeValue = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={safeValue}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
          aria-label={label}
        />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm uppercase focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>
    </div>
  )
}

const isMissingTable = (error) =>
  Boolean(
    error &&
      (error.code === 'PGRST205' ||
        error.code === '42P01' ||
        /could not find the table '?public\.configuracion'?|relation .*configuracion.* does not exist/i.test(
          `${error.message} ${error.details}`
        ))
  )

const isMissingColumn = (error, column) =>
  Boolean(
    error &&
      (error.code === 'PGRST204' ||
        error.code === '42703' ||
        new RegExp(column, 'i').test(`${error.message} ${error.details}`))
  )

export function StoreSettings() {
  const { settings, refresh } = useStoreSettings()
  const [form, setForm] = useState(settings)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [status, setStatus] = useState(null)
  const [migrationMissing, setMigrationMissing] = useState(false)
  const logoInputRef = useRef(null)

  useEffect(() => {
    setForm(settings)
  }, [settings])

  useEffect(() => {
    let active = true

    supabase
      .from('configuracion')
      .select('id')
      .eq('id', 1)
      .maybeSingle()
      .then(({ error }) => {
        if (!active) return
        if (error && isMissingTable(error)) setMigrationMissing(true)
      })

    return () => {
      active = false
    }
  }, [])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setStatus(null)
  }

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const validation = validateImageFile(file)
    if (validation) {
      setStatus({ type: 'error', text: validation })
      return
    }

    setUploadingLogo(true)
    setStatus(null)
    const result = await uploadProductImage(file, `logo-${form.nombre_tienda || 'tienda'}`)
    setUploadingLogo(false)

    if (result.error) {
      setStatus({ type: 'error', text: result.error })
      return
    }

    setForm((prev) => ({ ...prev, icono_url: result.url }))
    setStatus({ type: 'ok', text: 'Logo subido. Guardá la configuración para aplicarlo.' })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setStatus(null)

    const base = {
      id: 1,
      nombre_tienda: (form.nombre_tienda || '').trim() || 'Tienda',
      descripcion: (form.descripcion || '').trim(),
      icono_url: (form.icono_url || '').trim() || null,
      color_primario: form.color_primario,
      color_secundario: form.color_secundario,
      color_acento: form.color_acento,
      sitio_web: (form.sitio_web || '').trim(),
      actualizado_en: new Date().toISOString(),
    }

    const payload = {
      ...base,
      fuente: form.fuente || 'Inter',
      costo_envio: Math.max(0, Number(form.costo_envio) || 0),
      recojo_activo: form.recojo_activo !== false,
      recojo_direccion: (form.recojo_direccion || '').trim() || null,
      recojo_lat: toNumberOrNull(form.recojo_lat),
      recojo_lng: toNumberOrNull(form.recojo_lng),
    }

    // Si alguna columna nueva todavía no existe, se omite y se reintenta.
    const omitted = []
    let { error } = await supabase.from('configuracion').upsert(payload)

    while (error) {
      const column = OPTIONAL_COLUMNS.find(
        (name) => name in payload && isMissingColumn(error, name)
      )
      if (!column) break
      delete payload[column]
      omitted.push(column)
      ;({ error } = await supabase.from('configuracion').upsert(payload))
    }

    if (error) {
      setStatus({
        type: 'error',
        text: isMissingTable(error)
          ? 'La tabla de configuración todavía no existe. Ejecutá supabase-migration-v2.sql en Supabase (sección 4).'
          : error.message || 'No se pudo guardar la configuración.',
      })
      setSaving(false)
      return
    }

    await refresh()
    setStatus({
      type: 'ok',
      text:
        omitted.length > 0
          ? `Configuración guardada. Para guardar también ${omitted.join(
              ', '
            )}, ejecutá supabase-migration-v5-envio-recojo.sql en Supabase.`
          : 'Configuración guardada correctamente.',
    })
    setSaving(false)
  }

  const previewName = (form.nombre_tienda || '').trim() || 'Tienda'
  const previewDescription =
    (form.descripcion || '').trim() || DEFAULT_STORE_SETTINGS.descripcion
  const previewIcon = (form.icono_url || '').trim()

  const pickupLat = Number(form.recojo_lat)
  const pickupLng = Number(form.recojo_lng)
  const pickupPosition =
    Number.isFinite(pickupLat) && Number.isFinite(pickupLng)
      ? [pickupLat, pickupLng]
      : [
          DEFAULT_STORE_SETTINGS.recojo_lat,
          DEFAULT_STORE_SETTINGS.recojo_lng,
        ]

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 text-primary p-2.5">
          <Palette size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Configuración</h1>
          <p className="text-slate-500">
            Personalizá el nombre, el icono, la descripción, los colores, el
            costo de envío y el punto de retiro. Se aplican a la tienda, al
            checkout, a las imágenes promocionales y al catálogo PDF.
          </p>
        </div>
      </div>

      {migrationMissing && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          La tabla de configuración todavía no existe. Ejecutá{' '}
          <strong>supabase-migration-v2.sql</strong> en Supabase (sección 4) para
          poder guardar estos cambios.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <Input
            label="Nombre de la tienda"
            name="nombre_tienda"
            value={form.nombre_tienda}
            onChange={handleChange}
            maxLength={40}
            required
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Logo / icono de la tienda
            </label>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="w-20 h-20 bg-white border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center flex-shrink-0">
                  {form.icono_url ? (
                    <img
                      src={form.icono_url}
                      alt="Logo de la tienda"
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <div className="text-slate-400">
                      <ImagePlus size={24} />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploadingLogo}
                      className="inline-flex items-center gap-2"
                    >
                      {uploadingLogo ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                      {uploadingLogo ? 'Subiendo…' : 'Subir logo'}
                    </Button>
                    {form.icono_url && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setForm((prev) => ({ ...prev, icono_url: '' }))}
                        className="text-slate-500"
                      >
                        Quitar
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Se usa en la barra superior, el panel admin, el favicon y las imágenes promocionales.
                  </p>
                  <Input
                    label="O pegá una URL"
                    name="icono_url"
                    type="url"
                    value={form.icono_url || ''}
                    onChange={handleChange}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Descripción
            </label>
            <textarea
              name="descripcion"
              value={form.descripcion || ''}
              onChange={handleChange}
              rows={3}
              maxLength={160}
              placeholder="Ej. Moda y accesorios en Camiri"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <p className="mt-1 text-xs text-slate-400">
              También se usa como meta descripción para buscadores.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Fuente (Google Fonts)
            </label>
            <select
              name="fuente"
              value={form.fuente || 'Inter'}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-sm text-slate-500" style={{ fontFamily: (FONT_OPTIONS.find((f) => f.id === (form.fuente || 'Inter')) || FONT_OPTIONS[0]).family }}>
              Vista previa: {form.nombre_tienda || 'Tienda'} — Los mejores productos al mejor precio.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <ColorField
              label="Color primario"
              value={form.color_primario}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, color_primario: value }))
              }
            />
            <ColorField
              label="Color primario oscuro"
              value={form.color_secundario}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, color_secundario: value }))
              }
            />
            <ColorField
              label="Color de acento"
              value={form.color_acento}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, color_acento: value }))
              }
            />
          </div>

          <Input
            label="Sitio web (para imágenes y PDF)"
            name="sitio_web"
            value={form.sitio_web}
            onChange={handleChange}
            placeholder="mpps.qzz.io/tienda-virtual"
          />

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
            <div className="flex items-center gap-2">
              <Truck size={18} className="text-primary" />
              <h2 className="font-semibold text-slate-800">Envío y retiro</h2>
            </div>

            <div>
              <Input
                label="Costo de envío (Bs)"
                name="costo_envio"
                type="number"
                min="0"
                step="0.01"
                value={form.costo_envio ?? 0}
                onChange={handleChange}
              />
              <p className="mt-1 text-xs text-slate-400">
                0 = envío gratis. Se suma al total cuando el cliente elige envío a
                domicilio.
              </p>
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
              <input
                type="checkbox"
                checked={form.recojo_activo !== false}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    recojo_activo: event.target.checked,
                  }))
                }
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium text-slate-700">
                  Permitir recojo en local
                </span>
                <span className="block text-xs text-slate-500">
                  El cliente puede retirar el pedido sin costo de envío.
                </span>
              </span>
            </label>

            <Input
              label="Dirección de retiro"
              name="recojo_direccion"
              value={form.recojo_direccion || ''}
              onChange={handleChange}
              placeholder="Ej: Avenida Bolívar final oeste"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Latitud del local"
                name="recojo_lat"
                type="number"
                step="any"
                value={form.recojo_lat ?? ''}
                onChange={handleChange}
                placeholder="-20.040637"
              />
              <Input
                label="Longitud del local"
                name="recojo_lng"
                type="number"
                step="any"
                value={form.recojo_lng ?? ''}
                onChange={handleChange}
                placeholder="-63.525621"
              />
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <LocationMap position={pickupPosition} readOnly />
            </div>

            <a
              href={`https://www.google.com/maps?q=${pickupPosition[0]},${pickupPosition[1]}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-primary hover:text-primary-dark"
            >
              <MapPin size={15} />
              Abrir ubicación en Google Maps
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            <Button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2"
            >
              {saving ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Save size={18} />
              )}
              {saving ? 'Guardando…' : 'Guardar configuración'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setForm(DEFAULT_STORE_SETTINGS)
                setStatus(null)
              }}
            >
              Restablecer
            </Button>
          </div>

          {status && (
            <p
              className={`text-sm ${
                status.type === 'ok' ? 'text-emerald-600' : 'text-red-600'
              }`}
            >
              {status.text}
            </p>
          )}
        </form>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-8 lg:self-start">
          <div>
            <h2 className="font-semibold text-slate-900">Vista previa</h2>
            <p className="text-xs text-slate-500">
              Así se verá la identidad de la tienda.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200" style={{ fontFamily: (FONT_OPTIONS.find((f) => f.id === (form.fuente || 'Inter')) || FONT_OPTIONS[0]).family }}>
            <div className="flex items-center justify-between px-4 py-3">
              <div
                className="flex items-center gap-2 font-bold"
                style={{ color: form.color_primario }}
              >
                {previewIcon ? (
                  <img
                    src={previewIcon}
                    alt=""
                    className="h-6 w-6 object-contain"
                  />
                ) : (
                  <Store size={22} />
                )}
                <span className="truncate">{previewName}</span>
              </div>
              <div
                className="rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: form.color_primario }}
              >
                3
              </div>
            </div>

            <div className="border-t border-slate-100 bg-slate-50 px-4 py-5 text-center">
              <p className="text-lg font-bold text-slate-800">
                Bienvenido a {previewName}
              </p>
              <p className="mt-1 text-sm text-slate-500">{previewDescription}</p>

              <div className="mt-4 flex justify-center gap-2">
                <span
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: form.color_primario }}
                >
                  Comprar
                </span>
                <span
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: form.color_secundario }}
                >
                  Ver más
                </span>
                <span
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: form.color_acento }}
                >
                  Oferta
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
            <p className="flex items-center gap-1.5 font-medium text-slate-700">
              <CheckCircle2 size={14} className="text-emerald-500" />
              Dónde se aplica
            </p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              <li>Barra superior y pie de página</li>
              <li>Botones y enlaces de la tienda</li>
              <li>Placas del generador de imágenes</li>
              <li>Catálogo PDF</li>
              <li>Favicon del sitio</li>
              <li>Checkout: envío y punto de retiro</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
