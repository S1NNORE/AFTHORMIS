import type { Theme } from './types'
import { getBlob } from './media'

export const DEFAULT_THEME: Theme = { accent: '#D4AF37', text: '#E9E6DC', bg: '#090C17', panel: '#12172A', bgDim: 70, bgBlur: 0, radius: 14 }

export const PRESETS: { name: string; t: Partial<Theme> }[] = [
  { name: 'Готика', t: { accent: '#D4AF37', text: '#E9E6DC', bg: '#090C17', panel: '#12172A' } },
  { name: 'Crunchyroll', t: { accent: '#F47521', text: '#F2F2F2', bg: '#0F0F0F', panel: '#1A1A1A' } },
  { name: 'Letterboxd', t: { accent: '#00E054', text: '#DDE3EA', bg: '#14181C', panel: '#1C2228' } },
  { name: 'AniList', t: { accent: '#3DB4F2', text: '#E3E9F2', bg: '#0B1622', panel: '#151F2E' } },
  { name: 'PlayStation', t: { accent: '#3D8BFF', text: '#EEF2FF', bg: '#05070F', panel: '#0E1424' } },
  { name: 'Сакура', t: { accent: '#FF7BAC', text: '#F7E9EF', bg: '#120A10', panel: '#1E121B' } },
  { name: 'Неон', t: { accent: '#B57BFF', text: '#ECE6FF', bg: '#0A0714', panel: '#151024' } },
  { name: 'Изумруд', t: { accent: '#5FD3A3', text: '#E2F2EA', bg: '#07110E', panel: '#0F1D18' } },
]

const hex = (h: string) => { const x = h.replace('#', ''); const n = parseInt(x.length === 3 ? x.split('').map(c => c + c).join('') : x, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
export const rgba = (h: string, a: number) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})` }
export const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t) }

let bgUrl = ''
export async function applyTheme(t: Theme = DEFAULT_THEME) {
  const r = document.documentElement.style
  r.setProperty('--gold', t.accent)
  r.setProperty('--gold2', mix(t.accent, '#ffffff', 0.35))
  r.setProperty('--gold-dim', rgba(t.accent, 0.14))
  r.setProperty('--text', t.text)
  r.setProperty('--mute', mix(t.text, t.bg, 0.4))
  r.setProperty('--mute2', mix(t.text, t.bg, 0.58))
  r.setProperty('--bg', t.bg)
  r.setProperty('--bg2', mix(t.bg, t.panel, 0.5))
  r.setProperty('--panel', t.panel)
  r.setProperty('--panel2', mix(t.panel, '#ffffff', 0.04))
  r.setProperty('--panel3', mix(t.panel, '#ffffff', 0.08))
  r.setProperty('--line', mix(t.panel, '#ffffff', 0.09))
  r.setProperty('--line2', mix(t.panel, '#ffffff', 0.16))
  r.setProperty('--r', t.radius + 'px')
  r.setProperty('--r2', Math.max(4, t.radius - 4) + 'px')
  r.setProperty('--panel-a', rgba(mix(t.panel, '#ffffff', 0.04), t.bgImage ? 0.82 : 0.92))
  r.setProperty('--panel-b', rgba(t.panel, t.bgImage ? 0.82 : 0.92))
  if (bgUrl) { URL.revokeObjectURL(bgUrl); bgUrl = '' }
  if (t.bgImage) { const b = await getBlob(t.bgImage); if (b) bgUrl = URL.createObjectURL(b) }
  r.setProperty('--bg-image', bgUrl ? `url(${bgUrl})` : 'none')
  r.setProperty('--bg-dim', String(t.bgDim / 100))
  r.setProperty('--bg-blur', t.bgBlur + 'px')
}

/** Доминирующий цвет картинки — для адаптивных фонов как у PS5 / Spotify */
export async function dominantColor(blob: Blob): Promise<string | undefined> {
  try {
    const bmp = await createImageBitmap(blob)
    const c = document.createElement('canvas'); c.width = 32; c.height = 32
    const x = c.getContext('2d')!; x.drawImage(bmp, 0, 0, 32, 32)
    const d = x.getImageData(0, 0, 32, 32).data
    let best = { s: -1, r: 0, g: 0, b: 0 }
    const buckets = new Map<string, { n: number; r: number; g: number; b: number }>()
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2]
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
      if (mx < 40 || mx - mn < 25) continue
      const k = `${r >> 5}${g >> 5}${b >> 5}`
      const e = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 }
      e.n++; e.r += r; e.g += g; e.b += b; buckets.set(k, e)
    }
    for (const e of buckets.values()) {
      const r = e.r / e.n, g = e.g / e.n, b = e.b / e.n
      const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255
      const score = e.n * (0.4 + sat)
      if (score > best.s) best = { s: score, r, g, b }
    }
    return best.s < 0 ? undefined : toHex(best.r, best.g, best.b)
  } catch { return undefined }
}
