// Хранилище медиафайлов (фото/видео) в IndexedDB — работает и в браузере, и в Tauri (Windows / Android / iOS).
const DB = 'afthormis-media'
const STORE = 'blobs'
let dbp: Promise<IDBDatabase> | null = null
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
  return dbp
}
const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
  const d = await db()
  return new Promise<T>((res, rej) => {
    const r = fn(d.transaction(STORE, mode).objectStore(STORE))
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
export const putBlob = (id: string, b: Blob) => tx('readwrite', s => s.put(b, id))
export const getBlob = (id: string) => tx<Blob | undefined>('readonly', s => s.get(id))
export const delBlob = (id: string) => tx('readwrite', s => s.delete(id))

const urlCache = new Map<string, string>()
export async function blobUrl(id: string) {
  if (urlCache.has(id)) return urlCache.get(id)!
  const b = await getBlob(id)
  if (!b) return ''
  const u = URL.createObjectURL(b)
  urlCache.set(id, u)
  return u
}

/** Уменьшенная копия картинки для превью — чтобы галерея летала даже с сотней скринов */
export async function makeThumb(file: Blob, max = 480): Promise<Blob | null> {
  if (!file.type.startsWith('image/')) return videoThumb(file, max)
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return await new Promise(r => c.toBlob(b => r(b), 'image/webp', 0.82))
  } catch { return null }
}

function videoThumb(file: Blob, max: number): Promise<Blob | null> {
  return new Promise(resolve => {
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'metadata'
    v.src = URL.createObjectURL(file)
    const done = (b: Blob | null) => { URL.revokeObjectURL(v.src); resolve(b) }
    v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3) }
    v.onseeked = () => {
      const k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight))
      const c = document.createElement('canvas')
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k)
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
      c.toBlob(b => done(b), 'image/webp', 0.8)
    }
    v.onerror = () => done(null)
    setTimeout(() => done(null), 8000)
  })
}
