import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { supabase } from '../lib/supabase'

export const DEFAULT_STORE_SETTINGS = {
  nombre_tienda: 'Tienda',
  descripcion: 'Los mejores productos al mejor precio',
  icono_url: '',
  color_primario: '#2563EB',
  color_secundario: '#1E40AF',
  color_acento: '#2563EB',
  sitio_web: 'mpps.qzz.io/tienda-virtual',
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

function applyFavicon(url) {
  if (typeof document === 'undefined') return
  let link = document.querySelector('link[rel~="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'icon')
    document.head.appendChild(link)
  }
  link.setAttribute(
    'href',
    url || `${import.meta.env.BASE_URL.replace(/\/$/, '')}/favicon.svg`
  )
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
