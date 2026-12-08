import { createClient } from '@supabase/supabase-js'
import { readdir, readFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

function loadEnvFile() {
  if (!existsSync('.env')) return
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/)
    if (!match) continue
    const [, key, raw] = match
    if (process.env[key]) continue
    process.env[key] = raw.trim().replace(/^['"]|['"]$/g, '')
  }
}

loadEnvFile()

const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@mpps.qzz.io'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Tienda2026!'
const BUCKET = 'productos'
const IMAGE_DIR = path.resolve('public/productos')
const SITE_PREFIX = 'https://mpps.qzz.io/tienda-virtual/productos/'

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el entorno.')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

const contentTypeFor = (name) => {
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.webp')) return 'image/webp'
  if (name.endsWith('.gif')) return 'image/gif'
  return 'image/jpeg'
}

const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
  email: ADMIN_EMAIL,
  password: ADMIN_PASSWORD,
})

if (authError) {
  console.error('No se pudo iniciar sesión como admin:', authError.message)
  process.exit(1)
}

console.log('Sesión iniciada como', authData.user.email)

const { data: products, error: productsError } = await supabase
  .from('productos')
  .select('id,nombre,imagen_url')
  .order('nombre')

if (productsError) {
  console.error('No se pudieron leer productos:', productsError.message)
  process.exit(1)
}

const files = (await readdir(IMAGE_DIR)).filter((name) => /\.(jpe?g|png|webp|gif)$/i.test(name))

let uploaded = 0
let updated = 0
let skipped = 0
let failed = 0

for (const fileName of files.sort()) {
  const filePath = path.join(IMAGE_DIR, fileName)
  const buffer = await readFile(filePath)
  const storagePath = `migrados/${fileName}`

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: contentTypeFor(fileName.toLowerCase()),
      cacheControl: '31536000',
      upsert: true,
    })

  if (uploadError) {
    console.error(`ERROR subiendo ${fileName}:`, uploadError.message)
    if (/bucket not found/i.test(uploadError.message)) {
      console.error('El bucket "productos" no existe. Ejecutá supabase-migration-v3-storage.sql primero.')
      process.exit(1)
    }
    failed += 1
    continue
  }

  uploaded += 1

  const { data: publicData } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(storagePath)
  const publicUrl = publicData.publicUrl

  const matching = products.filter((product) => {
    const url = product.imagen_url || ''
    return url.includes(`/productos/${fileName}`)
  })

  if (matching.length === 0) {
    console.log(`- ${fileName}: subida (sin producto asociado)`)
    skipped += 1
    continue
  }

  for (const product of matching) {
    const { error: updateError } = await supabase
      .from('productos')
      .update({ imagen_url: publicUrl })
      .eq('id', product.id)

    if (updateError) {
      console.error(`  ERROR actualizando ${product.nombre}:`, updateError.message)
      failed += 1
    } else {
      updated += 1
      console.log(`✓ ${fileName} -> ${product.nombre}`)
    }
  }
}

console.log('')
console.log(`Listo. Subidas: ${uploaded}. Productos actualizados: ${updated}. Sin producto: ${skipped}. Errores: ${failed}.`)