import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const BASE = 'https://mpps.qzz.io/tienda-virtual'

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

const supabaseUrl = process.env.VITE_SUPABASE_URL
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY

let products = []

if (supabaseUrl && supabaseKey) {
  try {
    const response = await fetch(
      `${supabaseUrl}/rest/v1/productos?select=id,updated_at,activo&activo=eq.true&order=updated_at.desc`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      }
    )

    if (response.ok) {
      products = await response.json()
    }
  } catch {
    products = []
  }
}

const entries = [
  { loc: `${BASE}/`, changefreq: 'daily', priority: '1.0' },
  { loc: `${BASE}/productos`, changefreq: 'daily', priority: '0.9' },
  ...products
    .filter((product) => product?.id)
    .map((product) => ({
      loc: `${BASE}/producto/${product.id}`,
      lastmod: product.updated_at ? String(product.updated_at).slice(0, 10) : undefined,
      changefreq: 'weekly',
      priority: '0.8',
    })),
]

const urls = entries
  .map(
    (entry) => `  <url>
    <loc>${entry.loc}</loc>
${entry.lastmod ? `    <lastmod>${entry.lastmod}</lastmod>\n` : ''}    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
  )
  .join('\n')

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`

writeFileSync('dist/sitemap.xml', xml)
console.log(`sitemap.xml generado con ${entries.length} URLs`)
