import { Navigate, Outlet, Link, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Boxes,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Package,
  Percent,
  Settings,
  ShoppingBag,
  Store,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useStoreSettings } from '../../hooks/useStoreSettings'

export function AdminLayout() {
  const navigate = useNavigate()
  const { user, loading, roleLoading, isAdmin, signOut } = useAuth()
  const { settings } = useStoreSettings()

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

  return (
    <div className="admin-shell min-h-screen bg-slate-50 flex">
      <aside className="no-print w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-6 border-b border-slate-200">
          <Link
            to="/admin/dashboard"
            className="flex items-center gap-2 text-primary font-bold text-xl"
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
            Admin
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-3 px-3 py-2 text-slate-600 hover:bg-slate-50 hover:text-primary rounded-lg transition-colors"
            >
              <item.icon size={20} />
              {item.label}
            </Link>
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

      <main className="admin-main flex-1 p-8">
        <Outlet />
      </main>
    </div>
  )
}
