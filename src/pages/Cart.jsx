import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Minus, Plus, ShoppingBag, Store, Trash2, Truck } from 'lucide-react'
import { useCart } from '../hooks/useCart'
import { useStoreSettings } from '../hooks/useStoreSettings'
import {
  descuentoPorcentaje,
  formatPrice,
  precioBase,
  precioFinal,
  stockDisponible,
} from '../lib/pricing'

export function Cart() {
  const { items, removeItem, updateQuantity, total, savings, clearCart } = useCart()
  const { settings } = useStoreSettings()
  const navigate = useNavigate()

  const shippingCost = Math.max(0, Number(settings.costo_envio) || 0)
  const pickupEnabled = settings.recojo_activo !== false
  const pickupAddress =
    (settings.recojo_direccion || '').trim() || 'Avenida Bolívar final oeste'

  const hasStockIssue = items.some(
    (item) => stockDisponible(item) <= 0 || item.cantidad > stockDisponible(item)
  )

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center">
          <ShoppingBag size={48} className="mx-auto text-slate-300 mb-4" />
          <h1 className="text-2xl font-bold text-slate-800">Tu carrito está vacío</h1>
          <p className="text-slate-500 mt-2">Agrega productos para continuar</p>
          <Link
            to="/productos"
            className="inline-block mt-6 bg-primary text-white px-6 py-3 rounded-lg font-medium hover:bg-primary-dark transition-colors"
          >
            Ver productos
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-slate-800 mb-8">Carrito de compras</h1>

      {hasStockIssue && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
          <p>
            Algunos productos ya no tienen stock suficiente. Quitá o ajustá las
            cantidades marcadas antes de finalizar la compra.
          </p>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => {
            const stock = stockDisponible(item)
            const descuento = descuentoPorcentaje(item)
            const finalPrice = precioFinal(item)
            const basePrice = precioBase(item)
            const atMax = stock > 0 && item.cantidad >= stock
            const noStock = stock <= 0

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex gap-3 sm:gap-4"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 bg-slate-100 rounded-lg overflow-hidden flex-shrink-0">
                  {item.imagen_url ? (
                    <img
                      src={item.imagen_url}
                      alt={item.nombre}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                      Sin imagen
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/producto/${item.id}`}
                      className="font-medium text-slate-800 hover:text-primary leading-snug line-clamp-2"
                    >
                      {item.nombre}
                    </Link>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-slate-400 hover:text-error transition-colors flex-shrink-0 p-1 -mr-1 -mt-1"
                      aria-label="Quitar del carrito"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

                  <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                    <p className="text-primary font-semibold">{formatPrice(finalPrice)}</p>
                    {descuento > 0 && (
                      <p className="text-xs text-slate-400 line-through">
                        {formatPrice(basePrice)}
                      </p>
                    )}
                    {descuento > 0 && (
                      <span className="text-[11px] font-bold text-rose-600">
                        -{descuento}%
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateQuantity(item.id, item.cantidad - 1)}
                        className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                        aria-label="Quitar una unidad"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center font-medium">{item.cantidad}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.cantidad + 1)}
                        disabled={atMax || noStock}
                        className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label="Agregar una unidad"
                        title={atMax ? 'No hay más stock disponible' : 'Agregar una unidad'}
                      >
                        <Plus size={14} />
                      </button>
                      <span className="text-xs text-slate-400">
                        {noStock
                          ? 'Sin stock'
                          : atMax
                            ? 'Máximo disponible'
                            : `${stock} disponibles`}
                      </span>
                    </div>

                    <span className="font-semibold text-slate-800 ml-auto">
                      {formatPrice(finalPrice * item.cantidad)}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sticky top-24">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Resumen</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal ({items.length} productos)</span>
                <span>{formatPrice(total + savings)}</span>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Descuento</span>
                  <span>-{formatPrice(savings)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Truck size={14} /> Envío a domicilio
                </span>
                <span>
                  {shippingCost > 0 ? formatPrice(shippingCost) : 'Gratis'}
                </span>
              </div>
              <div className="border-t border-slate-200 pt-3 flex justify-between font-semibold text-slate-800">
                <span>Total</span>
                <span className="text-primary text-lg">
                  {formatPrice(total + shippingCost)}
                </span>
              </div>
            </div>

            {pickupEnabled && (
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-success/5 border border-success/20 p-3 text-xs text-slate-600">
                <Store size={15} className="text-success mt-0.5 flex-shrink-0" />
                <p>
                  También podés retirar en <strong>{pickupAddress}</strong> sin
                  costo de envío.
                </p>
              </div>
            )}

            <button
              onClick={() => navigate('/checkout')}
              disabled={hasStockIssue}
              className="w-full mt-6 bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Finalizar compra
            </button>

            <button
              onClick={clearCart}
              className="w-full mt-3 text-slate-500 hover:text-error text-sm py-2"
            >
              Vaciar carrito
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
