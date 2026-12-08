import { useState } from 'react'
import { Navigate, Outlet, Link, NavLink, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Boxes,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Percent,
  Settings,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useStoreSettings } from '../../hooks/useStoreSettings'

export function AdminLayout() {
  const navigate = useNavigate()
  const { user, loading, roleLoading, isAdmin, signOut } = useAuth()
  const { settings } = useStoreSettings()
  const [menuOpen, setMenuOpen] = useState(false)

  const handleLogout = async () => {
    await signOut()
    navigate('/admin')
  }

  if (loading || roleLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500">
        Verificando acceso…
      </div>
    )
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin" replace />
  }

  const navItems = [
    { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/admin/productos', icon: Package, label: 'Productos' },
    { to: '/admin/inventario', icon: Boxes, label: 'Inventario' },
    { to: '/admin/descuentos', icon: Percent, label: 'Descuentos' },
    { to: '/admin/catalogo', icon: BookOpen, label: 'Catálogo PDF' },
    { to: '/admin/imagenes', icon: ImageIcon, label: 'Imágenes' },
    { to: '/admin/pedidos', icon: ShoppingBag, label: 'Pedidos' },
    { to: '/admin/configuracion', icon: Settings, label: 'Configuración' },
  ]

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
      isActive
        ? 'bg-primary/10 text-primary font-medium'
        : 'text-slate-600 hover:bg-slate-50 hover:text-primary'
    }`

  const brand = (
    <Link
      to="/admin/dashboard"
      className="flex items-center gap-2 text-primary font-bold text-xl"
      onClick={() => setMenuOpen(false)}
    >
      {settings.icono_url ? (
        <img
          src={settings.icono_url}
          alt={settings.nombre_tienda}
          className="w-6 h-6 object-contain"
        />
      ) : (
        <Store size={24} />
      )}
      <span className="truncate">Admin</span>
    </Link>
  )

  return (
    <div className="admin-shell min-h-screen bg-slate-50">
      {/* Header móvil */}
      <header className="no-print lg:hidden sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="flex items-center justify-between gap-3 px-4 h-14">
          {brand}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="p-2 -mr-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-100 px-3 py-3 bg-white">
            <nav className="space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className={navLinkClass}
                >
                  <item.icon size={20} />
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 border-t border-slate-100 pt-3">
              <div className="px-3 text-sm text-slate-500 truncate mb-2">
                {user?.email}
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-3 py-2 text-slate-600 hover:bg-red-50 hover:text-error rounded-lg transition-colors w-full"
              >
                <LogOut size={20} />
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="lg:flex">
        <aside className="no-print hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col min-h-screen sticky top-0 self-start">
          <div className="p-6 border-b border-slate-200">{brand}</div>

          <nav className="flex-1 p-4 space-y-1">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={navLinkClass}>
                <item.icon size={20} />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-200">
            <div className="text-sm text-slate-500 mb-3 truncate">{user?.email}</div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-3 py-2 text-slate-600 hover:bg-red-50 hover:text-error rounded-lg transition-colors w-full"
            >
              <LogOut size={20} />
              Cerrar sesión
            </button>
          </div>
        </aside>

        <main className="admin-main flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
