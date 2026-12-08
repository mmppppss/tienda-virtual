import { supabase } from './supabase'

export const PRODUCT_IMAGE_BUCKET = 'productos'
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]

const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

const slugify = (value) =>
  String(value || 'producto')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48) || 'producto'

const randomSuffix = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().slice(0, 8)
  }
  return Math.random().toString(36).slice(2, 10)
}

export function validateImageFile(file) {
  if (!file) return 'Seleccioná una imagen.'

  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Formato no permitido. Usá JPG, PNG, WebP o GIF.'
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return 'La imagen supera el límite de 5 MB.'
  }

  return null
}

export function buildImagePath(file, productName) {
  const ext = EXTENSIONS[file.type] || 'jpg'
  return `${slugify(productName)}-${Date.now()}-${randomSuffix()}.${ext}`
}

export function isStorageImage(url) {
  return Boolean(
    url && url.includes(`/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`)
  )
}

function friendlyUploadError(error) {
  const message = `${error?.message || ''} ${error?.error || ''}`

  if (/bucket not found/i.test(message)) {
    return 'El bucket "productos" todavía no existe. Ejecutá supabase-migration-v3-storage.sql en Supabase.'
  }

  if (/row-level security|unauthorized|403/i.test(message)) {
    return 'Tu cuenta no tiene permisos para subir imágenes. Verificá que seas administrador y que la migración v3 esté aplicada.'
  }

  return error?.message || 'No se pudo subir la imagen. Intentá nuevamente.'
}

export async function uploadProductImage(file, productName) {
  const validation = validateImageFile(file)
  if (validation) {
    return { error: validation }
  }

  const path = buildImagePath(file, productName)
  const { error } = await supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: '31536000',
      contentType: file.type,
      upsert: false,
    })

  if (error) {
    return { error: friendlyUploadError(error) }
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .getPublicUrl(path)

  return { url: data.publicUrl, path }
}

export async function deleteProductImage(url) {
  if (!isStorageImage(url)) return { skipped: true }

  const marker = `/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`
  const path = url.slice(url.indexOf(marker) + marker.length).split('?')[0]
  const { error } = await supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .remove([path])

  return { error }
}
