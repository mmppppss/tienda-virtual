import { useStoreSettings } from '../../hooks/useStoreSettings'

export function Footer() {
  const { settings } = useStoreSettings()

  return (
    <footer className="bg-slate-50 border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-slate-500 text-sm">
          <p className="font-medium text-slate-700">{settings.nombre_tienda}</p>
          <p className="mt-1">{settings.descripcion}</p>
          <p className="mt-3">
            &copy; {new Date().getFullYear()} {settings.nombre_tienda}. Todos los
            derechos reservados.
          </p>
          <p className="mt-1">Precios en BS (Bolivianos)</p>
          <p className="mt-3 text-slate-400">
            Hecho por{' '}
            <a
              href="https://softproject.qzz.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-500 hover:text-primary underline underline-offset-2"
            >
              SoftProject
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}
