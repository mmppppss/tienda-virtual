import { useEffect } from 'react'
import { descuentoPorcentaje, precioFinal, stockDisponible } from '../lib/pricing'
import { useStoreSettings } from './useStoreSettings'

export const SITE_URL = 'https://mpps.qzz.io/tienda-virtual'
export const DEFAULT_SEO_IMAGE =
  'https://nzzvsorqohguxrwsxwks.supabase.co/storage/v1/object/public/productos/migrados/01.jpeg'

export function absoluteUrl(path = '/') {
  if (/^https?:\/\//i.test(path)) return path
  return `${SITE_URL}/${String(path).replace(/^\/+/, '')}`
}

function upsertMeta(attribute, key, content) {
  if (!key || !content) return
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function upsertLink(rel, href) {
  if (!href) return
  let element = document.head.querySelector(`link[rel="${rel}"]`)
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
}

export function useSEO({
  title,
  description,
  image,
  path,
  type = 'website',
  jsonLd,
} = {}) {
  const { settings } = useStoreSettings()
  const url = absoluteUrl(path || '/')
  const ogImage = image || settings?.icono_url || DEFAULT_SEO_IMAGE
  const json = jsonLd ? JSON.stringify(jsonLd) : ''

  useEffect(() => {
    if (title) document.title = title
    if (description) {
      upsertMeta('name', 'description', description)
    }

    upsertMeta('property', 'og:type', type)
    upsertMeta('property', 'og:title', title)
    upsertMeta('property', 'og:description', description)
    upsertMeta('property', 'og:url', url)
    upsertMeta('property', 'og:image', ogImage)

    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', title)
    upsertMeta('name', 'twitter:description', description)
    upsertMeta('name', 'twitter:image', ogImage)

    upsertLink('canonical', url)

    let script = null
    if (json) {
      script = document.createElement('script')
      script.type = 'application/ld+json'
      script.setAttribute('data-seo-jsonld', '')
      script.text = json
      document.head.appendChild(script)
    }

    return () => {
      if (script) script.remove()
    }
  }, [title, description, ogImage, url, type, json])
}

export function productJsonLd(product, storeName = 'Tienda') {
  if (!product) return null

  const finalPrice = precioFinal(product)
  const stock = stockDisponible(product)
  const url = absoluteUrl(`producto/${product.id}`)
  const discount = descuentoPorcentaje(product)

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.nombre,
    description: product.descripcion || undefined,
    image: product.imagen_url ? [product.imagen_url] : undefined,
    sku: product.id,
    category: product.categoria || undefined,
    brand: {
      '@type': 'Brand',
      name: storeName,
    },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'BOB',
      price: finalPrice.toFixed(2),
      availability:
        stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      ...(discount > 0
        ? {
            priceSpecification: {
              '@type': 'PriceSpecification',
              price: finalPrice.toFixed(2),
              priceCurrency: 'BOB',
            },
          }
        : {}),
    },
  }
}
