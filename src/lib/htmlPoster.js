import { supabase } from './supabase'

export const HTML_TEMPLATE_KEY = 'tienda-html-poster-template'
export const HTML_TEMPLATE_COLUMN = 'html_poster_template'

let appStylesCache = ''

export const DEFAULT_HTML_TEMPLATE = `<div style="
  width:100%;height:100%;margin:0;box-sizing:border-box;
  font-family: var(--font-sans, Inter, system-ui, sans-serif);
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

function cssForHtml(styles) {
  // Evita que un `</style>` dentro del CSS rompa el documento.
  return String(styles || '').replace(/<\/style/gi, '<\\/style')
}

function cssForSvg(styles) {
  // En SVG el CSS va dentro de CDATA; hay que neutralizar el cierre de CDATA.
  return String(styles || '').replace(/]]>/g, ']]]]><![CDATA[>')
}

export function collectAppStyles({ force = false } = {}) {
  if (typeof document === 'undefined') return ''
  if (appStylesCache && !force) return appStylesCache

  const chunks = []
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.disabled) continue
    let rules = null
    try {
      rules = sheet.cssRules
    } catch {
      // Hojas de otro origen (ej. Google Fonts): no se pueden leer.
      continue
    }
    if (!rules) continue
    for (const rule of Array.from(rules)) {
      try {
        chunks.push(rule.cssText)
      } catch {
        /* regla ilegible, se omite */
      }
    }
  }

  appStylesCache = chunks.join('\n')
  return appStylesCache
}

export function buildHtmlDocument(
  html,
  width,
  height,
  { styles = '', theme = '', fontHref = '' } = {}
) {
  const fontLink = fontHref
    ? `<link rel="stylesheet" href="${fontHref}" />`
    : ''
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
${fontLink}
<style>
${cssForHtml(styles)}
${cssForHtml(theme)}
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

export async function renderHtmlToCanvas(
  canvas,
  { html, width, height, data, styles = '', theme = '' }
) {
  const prepared = applyTemplate(html, {
    ...data,
    image: await imageToDataUrl(data.image),
  })

  const svgStyles = `${theme}\n${styles}\nhtml,body{margin:0;padding:0;width:${width}px;height:${height}px;overflow:hidden;font-family:var(--font-sans,sans-serif);line-height:1.5}*{box-sizing:border-box}`

  // Renderizar HTML en SVG foreignObject -> imagen -> canvas.
  // El CSS va en CDATA para que el SVG siga siendo XML válido.
  const blob = new Blob(
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <foreignObject width="100%" height="100%">
      <div xmlns="http://www.w3.org/1999/xhtml" class="html-poster-root" style="width:${width}px;height:${height}px;margin:0;padding:0;overflow:hidden;font-family:var(--font-sans,sans-serif);line-height:1.5;">
        <style><![CDATA[${cssForSvg(svgStyles)}]]></style>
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

export function isMissingHtmlTemplateColumn(error) {
  if (!error) return false
  const message = `${error.message || ''} ${error.details || ''} ${
    error.hint || ''
  }`.toLowerCase()
  return (
    error.code === 'PGRST204' ||
    message.includes(HTML_TEMPLATE_COLUMN.toLowerCase())
  )
}

export async function saveHtmlPosterTemplate(template) {
  const { error } = await supabase.from('configuracion').upsert({
    id: 1,
    [HTML_TEMPLATE_COLUMN]: template,
  })
  return { error }
}

export async function resetHtmlPosterTemplate() {
  const { error } = await supabase
    .from('configuracion')
    .update({ [HTML_TEMPLATE_COLUMN]: null })
    .eq('id', 1)
  return { error }
}
