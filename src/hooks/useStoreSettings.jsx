import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { supabase } from '../lib/supabase'

export const FONT_OPTIONS = [
  { id: 'Inter', label: 'Inter', family: '"Inter", sans-serif' },
  { id: 'Poppins', label: 'Poppins', family: '"Poppins", sans-serif' },
  { id: 'Montserrat', label: 'Montserrat', family: '"Montserrat", sans-serif' },
  { id: 'Nunito', label: 'Nunito', family: '"Nunito", sans-serif' },
  { id: 'Lato', label: 'Lato', family: '"Lato", sans-serif' },
  { id: 'Rubik', label: 'Rubik', family: '"Rubik", sans-serif' },
  { id: 'DM Sans', label: 'DM Sans', family: '"DM Sans", sans-serif' },
  { id: 'Outfit', label: 'Outfit', family: '"Outfit", sans-serif' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', family: '"Plus Jakarta Sans", sans-serif' },
  { id: 'Raleway', label: 'Raleway', family: '"Raleway", sans-serif' },
  { id: 'Playfair Display', label: 'Playfair Display', family: '"Playfair Display", serif' },
  { id: 'Libre Baskerville', label: 'Libre Baskerville', family: '"Libre Baskerville", serif' },
]

export const DEFAULT_STORE_SETTINGS = {
  nombre_tienda: 'Tienda',
  descripcion: 'Los mejores productos al mejor precio',
  icono_url: '',
  color_primario: '#2563EB',
  color_secundario: '#1E40AF',
  color_acento: '#2563EB',
  sitio_web: 'mpps.qzz.io/tienda-virtual',
  fuente: 'Inter',
  costo_envio: 0,
  recojo_activo: true,
  recojo_direccion: 'Avenida Bolívar final oeste',
  recojo_lat: -20.040637031187934,
  recojo_lng: -63.525620890069405,
}

const StoreSettingsContext = createContext(null)

function applyTheme(settings) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.setProperty('--color-primary', settings.color_primario)
  root.style.setProperty('--color-primary-dark', settings.color_secundario)
  root.style.setProperty('--color-primary-light', settings.color_acento)
  root.style.setProperty('--color-accent', settings.color_acento)
}

function applyFont(fontName) {
  if (typeof document === 'undefined') return
  const font = FONT_OPTIONS.find((item) => item.id === fontName) || FONT_OPTIONS[0]
  const family = font.family
  document.documentElement.style.setProperty('--font-sans', family)
  document.body.style.fontFamily = family

  // Cargar desde Google Fonts (Inter ya viene en index.html, pero lo dejamos por si cambia).
  const id = `gf-${font.id.replace(/\s+/g, '-').toLowerCase()}`
  const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font.id)}:wght@400;500;600;700;800&display=swap`
  let link = document.getElementById(id)
  if (!link) {
    // quitar links previos de fuentes dinámicas
    document.head.querySelectorAll('link[data-dynamic-font="1"]').forEach((el) => el.remove())
    link = document.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.dataset.dynamicFont = '1'
    link.href = href
    document.head.appendChild(link)
  }
}

function applyFavicon(url) {
  if (typeof document === 'undefined') return
  const href = url || `${import.meta.env.BASE_URL.replace(/\/$/, '')}/favicon.svg`

  const ensure = (rel, extra = {}) => {
    let link = document.head.querySelector(`link[rel="${rel}"]`)
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', rel)
      document.head.appendChild(link)
    }
    Object.entries(extra).forEach(([k, v]) => link.setAttribute(k, v))
    link.setAttribute('href', href)
    return link
  }

  // quitar iconos previos que puedan quedar (ej. vite.svg)
  document.head
    .querySelectorAll('link[rel~="icon"]')
    .forEach((el) => {
      el.setAttribute('href', href)
      if (url) el.removeAttribute('type')
    })

  ensure('icon')
  ensure('shortcut icon')
  ensure('apple-touch-icon')
}

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_STORE_SETTINGS)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('configuracion')
      .select('*')
      .eq('id', 1)
      .maybeSingle()

    if (!error && data) {
      setSettings({ ...DEFAULT_STORE_SETTINGS, ...data })
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    applyTheme(settings)
    applyFont(settings.fuente)
    applyFavicon(settings.icono_url)
  }, [settings])

  const value = useMemo(
    () => ({ settings, loading, refresh }),
    [settings, loading, refresh]
  )

  return (
    <StoreSettingsContext.Provider value={value}>
      {children}
    </StoreSettingsContext.Provider>
  )
}

export function useStoreSettings() {
  const context = useContext(StoreSettingsContext)
  if (!context) {
    throw new Error('useStoreSettings must be used within StoreSettingsProvider')
  }
  return context
}
