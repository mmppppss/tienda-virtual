export const HTML_TEMPLATE_KEY = 'tienda-html-poster-template'

export const DEFAULT_HTML_TEMPLATE = `<div style="
  width:100%;height:100%;margin:0;box-sizing:border-box;
  font-family: Inter, system-ui, sans-serif;
  background: linear-gradient(135deg, {{secondary}} 0%, {{primary}} 50%, {{accent}} 100%);
  color: white; display:flex; flex-direction:column; padding:56px;
  position:relative; overflow:hidden;
">
  <div style="position:absolute; top:-120px; right:-120px; width:360px; height:360px; border-radius:50%; background:rgba(255,255,255,0.10);"></div>
  <div style="position:absolute; bottom:-140px; left:-100px; width:340px; height:340px; border-radius:50%; background:rgba(255,255,255,0.08);"></div>

  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:28px;">
    <div style="font-weight:800; letter-spacing:0.18em; font-size:24px; text-transform:uppercase;">{{brand}}</div>
    <div style="background:rgba(255,255,255,0.18); padding:10px 18px; border-radius:999px; font-weight:700; font-size:18px;">{{badge}}</div>
  </div>

  <div style="flex:1; min-height:0; background:rgba(255,255,255,0.12); border-radius:28px; padding:18px; display:flex; align-items:center; justify-content:center; backdrop-filter: blur(2px);">
    <img src="{{image}}" alt="" style="max-width:100%; max-height:100%; width:100%; height:100%; object-fit:contain; border-radius:18px;" />
  </div>

  <div style="margin-top:28px; text-align:center;">
    <div style="font-size:58px; line-height:1.05; font-weight:800; margin-bottom:10px;">{{title}}</div>
    <div style="font-size:24px; opacity:0.9; margin-bottom:20px;">{{subtitle}}</div>
    <div style="display:inline-block; background:white; color:#111827; padding:16px 34px; border-radius:999px; font-size:42px; font-weight:800;">{{price}}</div>
    <div style="margin-top:18px; font-size:18px; opacity:0.8; letter-spacing:0.08em;">{{site}}</div>
  </div>
</div>`

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function applyTemplate(template, data) {
  const map = {
    title: escapeHtml(data.title),
    subtitle: escapeHtml(data.subtitle),
    price: escapeHtml(data.price),
    badge: escapeHtml(data.badge),
    image: escapeHtml(data.image),
    brand: escapeHtml(data.brand),
    site: escapeHtml(data.site),
    primary: escapeHtml(data.primary),
    secondary: escapeHtml(data.secondary),
    accent: escapeHtml(data.accent),
  }

  return String(template || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => map[key] ?? '')
}

export function buildHtmlDocument(html, width, height) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body { margin:0; padding:0; width:${width}px; height:${height}px; overflow:hidden; background:#fff; }
  * { box-sizing: border-box; }
</style>
</head>
<body>${html}</body>
</html>`
}

async function imageToDataUrl(url) {
  if (!url) return ''
  if (url.startsWith('data:')) return url
  try {
    const response = await fetch(url, { mode: 'cors' })
    const blob = await response.blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('No se pudo leer la imagen'))
      reader.readAsDataURL(blob)
    })
  } catch {
    // Si CORS falla, usamos la URL original (puede fallar al exportar).
    return url
  }
}

export async function renderHtmlToCanvas(canvas, { html, width, height, data }) {
  const prepared = applyTemplate(html, {
    ...data,
    image: await imageToDataUrl(data.image),
  })

  // Renderizar HTML en SVG foreignObject -> imagen -> canvas.
  const blob = new Blob(
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <foreignObject width="100%" height="100%">
      <div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;margin:0;padding:0;overflow:hidden;">
        <style>html,body{margin:0;padding:0;width:${width}px;height:${height}px;overflow:hidden}*{box-sizing:border-box}</style>
        ${prepared}
      </div>
    </foreignObject>
  </svg>`,
    ],
    { type: 'image/svg+xml;charset=utf-8' }
  )

  const url = URL.createObjectURL(blob)
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('No se pudo renderizar la plantilla HTML. Revisá el HTML.'))
      image.src = url
    })
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
  } finally {
    URL.revokeObjectURL(url)
  }
}
