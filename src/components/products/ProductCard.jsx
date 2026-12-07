import { Link } from 'react-router-dom'
import { Check, ShoppingBag } from 'lucide-react'
import { useCart } from '../../hooks/useCart'
import {
  descuentoPorcentaje,
  formatPrice,
  precioBase,
  precioFinal,
  stockDisponible,
} from '../../lib/pricing'

export function ProductCard({ product }) {
  const { items, addItem } = useCart()

  const stock = stockDisponible(product)
  const inCart = items.find((item) => item.id === product.id)?.cantidad ?? 0
  const descuento = descuentoPorcentaje(product)
  const finalPrice = precioFinal(product)
  const basePrice = precioBase(product)
  const maxed = stock > 0 && inCart >= stock
  const outOfStock = stock <= 0
  const disabled = outOfStock || maxed

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow flex flex-col">
      <Link to={`/producto/${product.id}`} className="relative block">
        <div className="aspect-square bg-slate-100">
          {product.imagen_url ? (
            <img
              src={product.imagen_url}
              alt={product.nombre}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              Sin imagen
            </div>
          )}
        </div>

        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {descuento > 0 && (
            <span className="bg-rose-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              -{descuento}%
            </span>
          )}
          {outOfStock && (
            <span className="bg-slate-900/85 text-white text-xs font-semibold px-2 py-0.5 rounded-full">
              Sin stock
            </span>
          )}
          {!outOfStock && maxed && (
            <span className="bg-amber-500 text-white text-xs font-semibold px-2 py-0.5 rounded-full">
              En tu carrito
            </span>
          )}
        </div>
      </Link>

      <div className="p-4 flex flex-col flex-1">
        <Link to={`/producto/${product.id}`}>
          <h3 className="font-medium text-slate-800 hover:text-primary truncate">
            {product.nombre}
          </h3>
        </Link>
        <p className="text-sm text-slate-500 mt-1 capitalize">{product.categoria}</p>

        <div className="flex items-end justify-between gap-2 mt-3">
          <div className="min-w-0">
            <span className="text-lg font-semibold text-primary block leading-tight">
              {formatPrice(finalPrice)}
            </span>
            {descuento > 0 && (
              <span className="text-xs text-slate-400 line-through">
                {formatPrice(basePrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => addItem(product)}
            disabled={disabled}
            aria-label={
              outOfStock
                ? 'Sin stock'
                : maxed
                  ? 'Ya tenés el máximo en el carrito'
                  : 'Agregar al carrito'
            }
            title={
              outOfStock
                ? 'Sin stock'
                : maxed
                  ? 'Ya tenés el máximo disponible en el carrito'
                  : 'Agregar al carrito'
            }
            className={`p-2 rounded-lg text-white transition-colors ${
              disabled
                ? 'bg-slate-300 cursor-not-allowed'
                : 'bg-primary hover:bg-primary-dark'
            }`}
          >
            {maxed ? <Check size={18} /> : <ShoppingBag size={18} />}
          </button>
        </div>

        {stock > 0 && stock <= 3 && (
          <p className="mt-2 text-xs text-amber-600">
            {maxed
              ? 'Ya tenés todas las unidades en el carrito'
              : `Últimas ${stock} unidad${stock === 1 ? '' : 'es'}`}
          </p>
        )}
        {!outOfStock && maxed && stock > 3 && (
          <p className="mt-2 text-xs text-amber-600">
            Ya tenés todas las unidades en el carrito
          </p>
        )}
      </div>
    </div>
  )
}
