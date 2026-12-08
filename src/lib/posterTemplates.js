const SANS = 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif'
const SERIF = 'Georgia, "Times New Roman", serif'

export const FORMATS = [
  { id: 'post', label: 'Post', hint: '1080 × 1080', w: 1080, h: 1080 },
  { id: 'story', label: 'Historia', hint: '1080 × 1920', w: 1080, h: 1920 },
]

export const TEMPLATES = [
  {
    id: 'oferta',
    name: 'Oferta',
    desc: 'Degradado intenso',
    badge: 'OFERTA',
    preview: 'linear-gradient(135deg, #1e3a8a 0%, #6d28d9 55%, #be185d 100%)',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    desc: 'Crema y elegante',
    badge: 'NUEVO',
    preview: 'linear-gradient(135deg, #f7f2e9 0%, #e6dcc9 100%)',
  },
  {
    id: 'liquidacion',
    name: 'Liquidación',
    desc: 'Amarillo y negro',
    badge: 'LIQUIDACIÓN',
    preview: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
  },
  {
    id: 'noche',
    name: 'Noche',
    desc: 'Oscuro con neón',
    badge: 'NUEVO INGRESO',
    preview: 'linear-gradient(135deg, #070b14 0%, #1e293b 100%)',
  },
]

export const money = (value) => {
  const n = Number(value)
  if (!Number.isFinite(n)) return 'Bs 0'
  const formatted = new Intl.NumberFormat('es-BO', {
    maximumFractionDigits: 2,
  }).format(n)
  return `Bs ${formatted}`
}

function normalizeHex(value, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? value : fallback
}

function hexToRgba(hex, alpha) {
  const safe = normalizeHex(hex, '#2563EB').slice(1)
  const r = parseInt(safe.slice(0, 2), 16)
  const g = parseInt(safe.slice(2, 4), 16)
  const b = parseInt(safe.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function contrastText(hex) {
  const safe = normalizeHex(hex, '#2563EB').slice(1)
  const r = parseInt(safe.slice(0, 2), 16)
  const g = parseInt(safe.slice(2, 4), 16)
  const b = parseInt(safe.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? '#0b1220' : '#f8fafc'
}

function fitFontSize(ctx, text, maxWidth, startSize, minSize, template) {
  let size = startSize
  ctx.font = template(size)
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= Math.max(1, startSize * 0.04)
    ctx.font = template(size)
  }
  return size
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new window.Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('No se pudo cargar la imagen'))
    image.src = url
  })
}

function roundRect(ctx, x, y, w, h, radius) {
  const r = Math.min(Math.max(radius, 0), w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function circle(ctx, x, y, r) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

function drawCover(ctx, image, x, y, w, h, radius = 0) {
  ctx.save()
  roundRect(ctx, x, y, w, h, radius)
  ctx.clip()

  const imageRatio = image.naturalWidth / image.naturalHeight
  const boxRatio = w / h
  let sw
  let sh
  let sx
  let sy

  if (imageRatio > boxRatio) {
    sh = image.naturalHeight
    sw = sh * boxRatio
    sx = (image.naturalWidth - sw) / 2
    sy = 0
  } else {
    sw = image.naturalWidth
    sh = sw / boxRatio
    sx = 0
    sy = (image.naturalHeight - sh) / 2
  }

  ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h)
  ctx.restore()
}

function drawPlaceholder(ctx, x, y, w, h, radius, dark = false) {
  const gradient = ctx.createLinearGradient(x, y, x + w, y + h)
  if (dark) {
    gradient.addColorStop(0, '#1e293b')
    gradient.addColorStop(1, '#0f172a')
  } else {
    gradient.addColorStop(0, '#e2e8f0')
    gradient.addColorStop(1, '#cbd5e1')
  }

  ctx.save()
  roundRect(ctx, x, y, w, h, radius)
  ctx.clip()
  ctx.fillStyle = gradient
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.55)' : '#64748b'
  ctx.font = `600 ${w * 0.045}px ${SANS}`
  ctx.textAlign = 'center'
  ctx.fillText('Sin imagen', x + w / 2, y + h / 2)
  ctx.restore()
}

function drawPhoto(ctx, image, x, y, w, h, radius = 0, dark = false) {
  if (!image) {
    drawPlaceholder(ctx, x, y, w, h, radius, dark)
    return
  }

  ctx.save()
  roundRect(ctx, x, y, w, h, radius)
  ctx.clip()

  if (typeof ctx.filter === 'string') {
    ctx.save()
    ctx.filter = `blur(${Math.round(w * 0.035)}px)`
    drawCover(ctx, image, x - w * 0.05, y - h * 0.05, w * 1.1, h * 1.1, 0)
    ctx.restore()
  } else {
    drawCover(ctx, image, x, y, w, h, 0)
  }

  ctx.fillStyle = 'rgba(7, 11, 20, 0.28)'
  ctx.fillRect(x, y, w, h)

  const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight)
  const imageWidth = image.naturalWidth * scale
  const imageHeight = image.naturalHeight * scale
  const imageX = x + (w - imageWidth) / 2
  const imageY = y + (h - imageHeight) / 2

  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = w * 0.025
  ctx.drawImage(image, imageX, imageY, imageWidth, imageHeight)
  ctx.restore()

  ctx.restore()
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []

  const lines = []
  let current = ''
  let truncated = false

  for (let i = 0; i < words.length; i += 1) {
    const candidate = current ? `${current} ${words[i]}` : words[i]

    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate
      continue
    }

    lines.push(current)
    current = words[i]

    if (lines.length === maxLines) {
      truncated = true
      break
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current)
  } else if (current) {
    truncated = true
  }

  if (truncated && lines.length) {
    let last = lines[lines.length - 1]
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1)
    }
    lines[lines.length - 1] = `${last.trimEnd()}…`
  }

  return lines
}

function drawWrapped(ctx, text, x, y, maxWidth, lineHeight, maxLines, align = 'center') {
  ctx.textAlign = align
  const lines = wrapLines(ctx, text, maxWidth, maxLines)
  lines.forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight)
  })
  return y + Math.max(0, lines.length - 1) * lineHeight
}

function drawBadge(ctx, label, x, y, options) {
  const text = String(label || '').toUpperCase()
  ctx.save()
  ctx.font = options.font
  const width = ctx.measureText(text).width + options.padX * 2
  const height = options.h

  if (options.bg) {
    ctx.fillStyle = options.bg
    roundRect(ctx, x, y, width, height, height / 2)
    ctx.fill()
  }
  if (options.border) {
    ctx.strokeStyle = options.border
    ctx.lineWidth = Math.max(2, height * 0.035)
    roundRect(ctx, x, y, width, height, height / 2)
    ctx.stroke()
  }

  ctx.fillStyle = options.color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + width / 2, y + height / 2 + 1)
  ctx.restore()

  return width
}

function drawPricePill(ctx, W, y, value, options) {
  const text = money(value)
  ctx.save()
  ctx.font = options.font
  let width = Math.max(ctx.measureText(text).width + options.padX * 2, options.minWidth)
  width = Math.min(width, W * 0.84)
  const x = (W - width) / 2

  ctx.fillStyle = options.bg
  roundRect(ctx, x, y, width, options.h, options.h / 2)
  ctx.fill()
  ctx.fillStyle = options.color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, W / 2, y + options.h / 2 + 1)
  ctx.restore()

  return width
}

function drawStoryCta(ctx, W, top, bottom, color, lineColor, text = 'PEDIDOS ABIERTOS') {
  const gap = bottom - top
  if (gap < W * 0.16) return

  const y = top + gap / 2
  ctx.save()
  ctx.font = `700 ${W * 0.022}px ${SANS}`
  ctx.letterSpacing = `${W * 0.008}px`
  const textWidth = ctx.measureText(text).width
  const lineWidth = Math.max(W * 0.05, (W * 0.62 - textWidth) / 2)
  const halfText = textWidth / 2
  const spacing = W * 0.025

  ctx.strokeStyle = lineColor
  ctx.lineWidth = Math.max(1.5, W * 0.0018)
  ctx.beginPath()
  ctx.moveTo(W / 2 - halfText - spacing - lineWidth, y - W * 0.008)
  ctx.lineTo(W / 2 - halfText - spacing, y - W * 0.008)
  ctx.moveTo(W / 2 + halfText + spacing, y - W * 0.008)
  ctx.lineTo(W / 2 + halfText + spacing + lineWidth, y - W * 0.008)
  ctx.stroke()

  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.fillText(text, W / 2, y)
  ctx.letterSpacing = '0px'
  ctx.restore()
}

function drawFooter(ctx, W, H, color, text = 'mpps.qzz.io/tienda-virtual', bottomOffset = H * 0.03) {
  ctx.fillStyle = color
  ctx.font = `500 ${W * 0.021}px ${SANS}`
  ctx.textAlign = 'center'
  ctx.fillText(text, W / 2, H - bottomOffset)
}

function drawOferta(ctx, W, H, data) {
  const pad = W * 0.07
  const gradient = ctx.createLinearGradient(0, 0, W, H)
  gradient.addColorStop(0, data.secondary)
  gradient.addColorStop(0.5, data.primary)
  gradient.addColorStop(1, data.accent)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = 'rgba(7, 11, 20, 0.28)'
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  circle(ctx, W * 0.92, H * 0.08, W * 0.3)
  circle(ctx, W * 0.04, H * 0.9, W * 0.26)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.textAlign = 'left'
  ctx.letterSpacing = `${W * 0.008}px`
  const brandSize = fitFontSize(
    ctx,
    data.brand,
    W * 0.55,
    W * 0.024,
    W * 0.014,
    (size) => `700 ${size}px ${SANS}`
  )
  const brandWidth = ctx.measureText(data.brand).width
  ctx.fillText(data.brand, pad, H * 0.075 + brandSize * 0.15)
  ctx.letterSpacing = '0px'
  ctx.fillStyle = data.accent
  circle(ctx, pad + brandWidth + W * 0.02, H * 0.068, W * 0.008)

  const top = H * 0.115
  const imgW = W - pad * 2
  const imgH = Math.min(imgW, H * (H > W ? 0.4 : 0.44))

  ctx.save()
  ctx.shadowColor = 'rgba(15, 23, 42, 0.45)'
  ctx.shadowBlur = W * 0.05
  ctx.shadowOffsetY = W * 0.018
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, pad - W * 0.008, top - W * 0.008, imgW + W * 0.016, imgH + W * 0.016, W * 0.04)
  ctx.fill()
  ctx.restore()

  drawPhoto(ctx, data.img, pad, top, imgW, imgH, W * 0.033)

  drawBadge(ctx, data.badge, pad + W * 0.035, top + W * 0.035, {
    bg: data.accent,
    color: contrastText(data.accent),
    font: `800 ${W * 0.028}px ${SANS}`,
    padX: W * 0.03,
    h: W * 0.06,
  })

  let y = top + imgH + H * (H > W ? 0.052 : 0.06)
  ctx.fillStyle = '#ffffff'
  ctx.font = `800 ${W * 0.068}px ${SANS}`
  let textEnd = drawWrapped(ctx, data.title, W / 2, y, W * 0.84, W * 0.08, H > W ? 3 : 2)

  if (data.subtitle) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)'
    ctx.font = `400 ${W * 0.029}px ${SANS}`
    textEnd = drawWrapped(ctx, data.subtitle, W / 2, textEnd + W * 0.045, W * 0.78, W * 0.039, 2)
  }

  const priceY = H - H * 0.09 - W * 0.115
  if (H > W) {
    drawStoryCta(
      ctx,
      W,
      textEnd + W * 0.05,
      priceY - W * 0.02,
      'rgba(255, 255, 255, 0.78)',
      'rgba(255, 255, 255, 0.35)'
    )
  }

  if (data.showPrice) {
    drawPricePill(ctx, W, priceY, data.price, {
      bg: data.accent,
      color: contrastText(data.accent),
      font: `800 ${W * 0.062}px ${SANS}`,
      minWidth: W * 0.36,
      padX: W * 0.06,
      h: W * 0.115,
    })
  }

  drawFooter(ctx, W, H, 'rgba(255, 255, 255, 0.62)', data.site)
}

function drawMinimal(ctx, W, H, data) {
  ctx.fillStyle = '#f6f0e5'
  ctx.fillRect(0, 0, W, H)

  const inset = W * 0.035
  ctx.strokeStyle = 'rgba(31, 41, 55, 0.55)'
  ctx.lineWidth = Math.max(2, W * 0.0018)
  ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2)

  ctx.fillStyle = '#1f2937'
  ctx.textAlign = 'center'
  ctx.letterSpacing = `${W * 0.011}px`
  fitFontSize(
    ctx,
    data.brand,
    W * 0.7,
    W * 0.023,
    W * 0.014,
    (size) => `600 ${size}px ${SANS}`
  )
  ctx.fillText(data.brand, W / 2, H * 0.075)
  ctx.letterSpacing = '0px'

  ctx.fillStyle = data.accent
  ctx.fillRect(W / 2 - W * 0.02, H * 0.09, W * 0.04, Math.max(2, W * 0.0025))

  const size = Math.min(W * 0.66, H * (H > W ? 0.43 : 0.5))
  const x = (W - size) / 2
  const y = H * (H > W ? 0.115 : 0.125)

  ctx.fillStyle = '#d8c9b0'
  ctx.fillRect(x + W * 0.012, y + W * 0.012, size, size)

  drawPhoto(ctx, data.img, x, y, size, size, W * 0.006)

  ctx.strokeStyle = 'rgba(31, 41, 55, 0.35)'
  ctx.lineWidth = Math.max(1, W * 0.0015)
  ctx.strokeRect(x, y, size, size)

  let yText = y + size + H * (H > W ? 0.045 : 0.055)
  ctx.fillStyle = '#1f2937'
  ctx.font = `600 ${W * 0.056}px ${SERIF}`
  let textEnd = drawWrapped(ctx, data.title, W / 2, yText, W * 0.76, W * 0.065, H > W ? 3 : 2)

  if (data.subtitle) {
    ctx.fillStyle = '#6b6257'
    ctx.font = `400 ${W * 0.026}px ${SANS}`
    textEnd = drawWrapped(ctx, data.subtitle, W / 2, textEnd + W * 0.042, W * 0.72, W * 0.036, 2)
  }

  if (H > W) {
    drawStoryCta(
      ctx,
      W,
      textEnd + W * 0.05,
      H - H * 0.12 - W * 0.08,
      hexToRgba(data.accent, 0.85),
      'rgba(31, 41, 55, 0.22)'
    )
  }

  if (data.showPrice) {
    ctx.fillStyle = 'rgba(31, 41, 55, 0.25)'
    ctx.fillRect(W / 2 - W * 0.05, H - H * 0.12, W * 0.1, Math.max(1, W * 0.0015))

    ctx.fillStyle = data.accent
    ctx.font = `700 ${W * 0.06}px ${SERIF}`
    ctx.textAlign = 'center'
    ctx.fillText(money(data.price), W / 2, H - H * 0.085)
  }

  drawFooter(ctx, W, H, 'rgba(31, 41, 55, 0.55)', data.site, H * 0.055)
}

function drawLiquidacion(ctx, W, H, data) {
  const ink = contrastText(data.accent)

  ctx.fillStyle = data.accent
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(W * 0.42, 0)
  ctx.lineTo(0, H * 0.16)
  ctx.closePath()
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(W, H)
  ctx.lineTo(W * 0.58, H)
  ctx.lineTo(W, H * 0.84)
  ctx.closePath()
  ctx.fill()

  ctx.save()
  ctx.globalAlpha = 0.1
  ctx.strokeStyle = ink
  ctx.lineWidth = W * 0.012
  for (let i = -2; i < 10; i += 1) {
    ctx.beginPath()
    ctx.moveTo(i * W * 0.12, 0)
    ctx.lineTo(i * W * 0.12 + W * 0.5, H * 0.5)
    ctx.stroke()
  }
  ctx.restore()

  ctx.fillStyle = data.accent
  ctx.textAlign = 'left'
  ctx.letterSpacing = `${W * 0.01}px`
  fitFontSize(
    ctx,
    data.brand,
    W * 0.46,
    W * 0.026,
    W * 0.014,
    (size) => `800 ${size}px ${SANS}`
  )
  ctx.fillText(data.brand, W * 0.06, H * 0.065)
  ctx.letterSpacing = '0px'

  const pad = W * 0.075
  const top = H * 0.125
  const imgW = W - pad * 2
  const imgH = Math.min(imgW, H * (H > W ? 0.42 : 0.41))

  ctx.save()
  ctx.shadowColor = hexToRgba(ink, 0.3)
  ctx.shadowBlur = W * 0.04
  ctx.shadowOffsetX = W * 0.012
  ctx.shadowOffsetY = W * 0.012
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(pad - W * 0.012, top - W * 0.012, imgW + W * 0.024, imgH + W * 0.024)
  ctx.restore()

  drawPhoto(ctx, data.img, pad, top, imgW, imgH, 0)

  ctx.strokeStyle = ink
  ctx.lineWidth = W * 0.012
  ctx.strokeRect(pad, top, imgW, imgH)

  drawBadge(ctx, data.badge, pad + W * 0.02, top + imgH - W * 0.075, {
    bg: ink,
    color: data.accent,
    font: `800 ${W * 0.024}px ${SANS}`,
    padX: W * 0.025,
    h: W * 0.05,
  })

  let y = top + imgH + H * (H > W ? 0.06 : 0.08)
  ctx.fillStyle = ink
  ctx.font = `800 ${W * 0.068}px ${SANS}`
  let textEnd = drawWrapped(ctx, data.title, W / 2, y, W * 0.84, W * 0.078, H > W ? 3 : 2)

  if (data.subtitle) {
    ctx.fillStyle = hexToRgba(ink, 0.75)
    ctx.font = `500 ${W * 0.028}px ${SANS}`
    textEnd = drawWrapped(ctx, data.subtitle, W / 2, textEnd + W * 0.042, W * 0.78, W * 0.038, 2)
  }

  const priceY = H - H * 0.06 - W * 0.115
  if (H > W) {
    drawStoryCta(
      ctx,
      W,
      textEnd + W * 0.05,
      priceY - W * 0.02,
      hexToRgba(ink, 0.7),
      hexToRgba(ink, 0.28)
    )
  }

  if (data.showPrice) {
    drawPricePill(ctx, W, priceY, data.price, {
      bg: ink,
      color: data.accent,
      font: `800 ${W * 0.062}px ${SANS}`,
      minWidth: W * 0.36,
      padX: W * 0.06,
      h: W * 0.115,
    })
  }

  drawFooter(ctx, W, H, hexToRgba(ink, 0.6), data.site)
}

function drawNoche(ctx, W, H, data) {
  ctx.fillStyle = '#070b14'
  ctx.fillRect(0, 0, W, H)

  let glow = ctx.createRadialGradient(W * 0.85, H * 0.08, 0, W * 0.85, H * 0.08, W * 0.75)
  glow.addColorStop(0, hexToRgba(data.accent, 0.28))
  glow.addColorStop(1, hexToRgba(data.accent, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  glow = ctx.createRadialGradient(W * 0.1, H * 0.92, 0, W * 0.1, H * 0.92, W * 0.7)
  glow.addColorStop(0, 'rgba(139, 92, 246, 0.22)')
  glow.addColorStop(1, 'rgba(139, 92, 246, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#e2e8f0'
  ctx.textAlign = 'left'
  ctx.letterSpacing = `${W * 0.008}px`
  fitFontSize(
    ctx,
    data.brand,
    W * 0.55,
    W * 0.024,
    W * 0.014,
    (size) => `700 ${size}px ${SANS}`
  )
  const brandWidth = ctx.measureText(data.brand).width
  ctx.fillText(data.brand, W * 0.06, H * 0.065)
  ctx.letterSpacing = '0px'
  ctx.fillStyle = data.accent
  circle(ctx, W * 0.06 + brandWidth + W * 0.02, H * 0.058, W * 0.007)

  const pad = W * 0.075
  const top = H * 0.11
  const imgW = W - pad * 2
  const imgH = Math.min(imgW, H * (H > W ? 0.42 : 0.45))

  ctx.save()
  ctx.shadowColor = hexToRgba(data.accent, 0.35)
  ctx.shadowBlur = W * 0.05
  ctx.strokeStyle = hexToRgba(data.accent, 0.55)
  ctx.lineWidth = Math.max(2, W * 0.003)
  roundRect(ctx, pad, top, imgW, imgH, W * 0.035)
  ctx.stroke()
  ctx.restore()

  drawPhoto(ctx, data.img, pad, top, imgW, imgH, W * 0.035, true)

  drawBadge(ctx, data.badge, pad + W * 0.03, top + W * 0.03, {
    bg: 'rgba(7, 11, 20, 0.72)',
    color: data.accent,
    border: hexToRgba(data.accent, 0.7),
    font: `700 ${W * 0.024}px ${SANS}`,
    padX: W * 0.025,
    h: W * 0.05,
  })

  let y = top + imgH + H * (H > W ? 0.06 : 0.065)
  ctx.fillStyle = '#f8fafc'
  ctx.font = `800 ${W * 0.066}px ${SANS}`
  let textEnd = drawWrapped(ctx, data.title, W / 2, y, W * 0.84, W * 0.078, H > W ? 3 : 2)

  if (data.subtitle) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)'
    ctx.font = `400 ${W * 0.028}px ${SANS}`
    textEnd = drawWrapped(ctx, data.subtitle, W / 2, textEnd + W * 0.042, W * 0.78, W * 0.038, 2)
  }

  const priceY = H - H * 0.085 - W * 0.115
  if (H > W) {
    drawStoryCta(
      ctx,
      W,
      textEnd + W * 0.05,
      priceY - W * 0.02,
      hexToRgba(data.accent, 0.85),
      hexToRgba(data.accent, 0.35)
    )
  }

  if (data.showPrice) {
    drawPricePill(ctx, W, priceY, data.price, {
      bg: data.accent,
      color: contrastText(data.accent),
      font: `800 ${W * 0.062}px ${SANS}`,
      minWidth: W * 0.36,
      padX: W * 0.06,
      h: W * 0.115,
    })
  }

  drawFooter(ctx, W, H, 'rgba(226, 232, 240, 0.5)', data.site)
}

const RENDERERS = {
  oferta: drawOferta,
  minimal: drawMinimal,
  liquidacion: drawLiquidacion,
  noche: drawNoche,
}

export function renderPoster(canvas, options) {
  const format = FORMATS.find((item) => item.id === options.formatId) || FORMATS[0]
  const template = TEMPLATES.find((item) => item.id === options.templateId) || TEMPLATES[0]
  const W = format.w
  const H = format.h

  canvas.width = W
  canvas.height = H

  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, W, H)
  ctx.textBaseline = 'alphabetic'

  const brandName =
    String(options.brand?.nombre_tienda || options.brand?.name || 'Tienda').trim() ||
    'Tienda'
  const primary = normalizeHex(options.brand?.color_primario, '#2563EB')
  const secondary = normalizeHex(options.brand?.color_secundario, '#1E40AF')
  const accent = normalizeHex(options.brand?.color_acento, primary)
  const site = String(
    options.brand?.sitio_web || 'mpps.qzz.io/tienda-virtual'
  )
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '')

  const data = {
    img: options.img || null,
    title: String(options.title || '').trim() || 'Producto destacado',
    subtitle: String(options.subtitle || '').trim(),
    price: options.price,
    showPrice:
      options.price !== '' &&
      options.price !== null &&
      options.price !== undefined,
    badge: String(options.badge || '').trim() || template.badge,
    brand: brandName.toUpperCase(),
    site,
    primary,
    secondary,
    accent,
  }

  const renderer = RENDERERS[template.id] || RENDERERS.oferta
  renderer(ctx, W, H, data)

  return { width: W, height: H }
}
