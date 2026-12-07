export const MAX_DESCUENTO = 90

export function descuentoPorcentaje(product) {
  const value = Number(
    product?.descuento_porcentaje ?? product?.descuento ?? 0
  )
  if (!Number.isFinite(value)) return 0
  return Math.min(Math.max(value, 0), MAX_DESCUENTO)
}

export function tieneDescuento(product) {
  return descuentoPorcentaje(product) > 0
}

export function precioBase(product) {
  const value = Number(product?.precio ?? 0)
  return Number.isFinite(value) ? value : 0
}

export function precioFinal(product) {
  const base = precioBase(product)
  const descuento = descuentoPorcentaje(product)
  if (!descuento) return base
  return Math.round(base * (100 - descuento)) / 100
}

export function ahorro(product) {
  const diff = precioBase(product) - precioFinal(product)
  return Math.max(0, Math.round(diff * 100) / 100)
}

export function stockDisponible(product) {
  const value = Number(product?.stock ?? 0)
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

export function formatPrice(value) {
  return new Intl.NumberFormat('es-BO', {
    style: 'currency',
    currency: 'BOB',
  }).format(Number(value) || 0)
}
