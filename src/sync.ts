import JSZip from 'jszip'
import type { AppData } from './types'
import { useStore, pickData, COLLECTIONS } from './store'
import { normalize } from './empty'
import { encryptBlob, decryptBlob, accountIdFromKey } from './crypto'
import { getBlob, putBlob } from './media'
import { isTauri } from './bridge'
import { download, dayKey } from './util'

/* =====================================================================
   Один аккаунт — все устройства.
   «Аккаунт» = ключ синхронизации. Одинаковый ключ на ПК, телефоне и планшете
   → устройства понимают друг друга. Данные всегда шифруются этим ключом,
   поэтому даже облачная папка (Google Drive / OneDrive / Dropbox) видит только шум.
   Слияние идёт по отметкам времени каждого объекта — правки с разных устройств не теряются.
   ===================================================================== */

const KEY_LS = 'afthormis-sync-key' // хранится только на этом устройстве, в бэкапы не попадает

export const getSyncKey = () => localStorage.getItem(KEY_LS) || ''
export async function setSyncKey(k: string) {
  if (k) localStorage.setItem(KEY_LS, k); else localStorage.removeItem(KEY_LS)
  const st = useStore.getState()
  st.setSettings({ sync: { ...(st.settings.sync || { withMedia: true }), accountId: k ? await accountIdFromKey(k) : undefined } })
}
export function generateKey() {
  const words = ['гоку', 'луффи', 'вергилий', 'сукуна', 'годжо', 'дракон', 'поезд', 'миграция', 'клинок', 'шторм', 'феникс', 'тень', 'янтарь', 'кобальт', 'руна', 'ворон', 'кристалл', 'вихрь', 'пламя', 'орбита']
  const r = crypto.getRandomValues(new Uint32Array(5))
  return Array.from(r, x => words[x % words.length]).join('-') + '-' + (r[0] % 900 + 100)
}

const LOCAL_ONLY: (keyof AppData['settings'])[] = ['dataFolder', 'sync', 'lock', 'deviceName']

/**
 * Слияние двух копий данных.
 * Каждый объект (задача, запись, тренировка…) сравнивается отдельно по времени последней правки — побеждает более свежая.
 * Если объект меняли на ОБОИХ устройствах после последней общей синхронизации (`since`),
 * проигравшая версия не теряется, а сохраняется в «Конфликты» — её можно восстановить одной кнопкой.
 */
export function mergeData(local: AppData, remote: AppData, since = 0): AppData {
  const conflicts: AppData['conflicts'] = []
  const out: AppData = { ...local }
  const stamps = { ...remote.stamps, ...local.stamps }
  for (const id in remote.stamps) stamps[id] = Math.max(remote.stamps[id] || 0, local.stamps[id] || 0)
  const deleted = { ...remote.deleted, ...local.deleted }
  for (const id in remote.deleted) deleted[id] = Math.max(remote.deleted[id] || 0, local.deleted[id] || 0)

  for (const k of COLLECTIONS) {
    const L = new Map(((local as any)[k] as { id: string }[]).map(x => [x.id, x]))
    const R = new Map(((remote as any)[k] as { id: string }[]).map(x => [x.id, x]))
    const ids = new Set([...L.keys(), ...R.keys()])
    const res: any[] = []
    for (const id of ids) {
      const l = L.get(id), r = R.get(id)
      const ls = local.stamps[id] || 0, rs = remote.stamps[id] || 0
      const pick = !l ? r : !r ? l : rs > ls ? r : l
      if (l && r && since && ls > since && rs > since && k !== 'activity' && k !== 'conflicts' && JSON.stringify(l) !== JSON.stringify(r)) {
        const loser: any = pick === l ? r : l
        conflicts.push({ id: `${id}-${Math.max(ls, rs)}`, collection: k, itemId: id, title: loser.title || loser.name || loser.text?.slice(0, 60) || loser.date || id, kept: pick === l ? 'local' : 'remote', other: loser, at: Date.now() })
      }
      const t = Math.max(l ? ls : 0, r ? rs : 0)
      if (deleted[id] && deleted[id] >= t) continue
      res.push(pick)
    }
    // сохраняем порядок: новые сверху для лент
    if (k === 'activity') res.sort((a, b) => b.at - a.at)
    if (k === 'tasks' || k === 'notes' || k === 'media' || k === 'journal' || k === 'memories') res.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    ;(out as any)[k] = k === 'activity' ? res.slice(0, 300) : res
  }
  const ach = { ...remote.achievements }
  for (const a in local.achievements) ach[a] = Math.min(local.achievements[a], ach[a] || Infinity)
  out.achievements = ach
  if ((remote.stamps.__settings || 0) > (local.stamps.__settings || 0)) {
    const keep: any = {}
    for (const f of LOCAL_ONLY) keep[f] = local.settings[f]
    out.settings = { ...remote.settings, ...keep }
  }
  if (conflicts.length) {
    const have = new Set(out.conflicts.map(c => c.id))
    out.conflicts = [...conflicts.filter(c => !have.has(c.id)), ...out.conflicts].slice(0, 200)
    for (const c of conflicts) stamps[c.id] = Date.now()
  }
  out.stamps = stamps
  out.deleted = deleted
  out.deviceId = local.deviceId
  return out
}

async function buildPackage(key: string, withMedia: boolean): Promise<Blob> {
  const st = useStore.getState()
  const d = pickData(st)
  const zip = new JSZip()
  zip.file('data.json', JSON.stringify({ ...d, settings: { ...d.settings, lock: undefined, dataFolder: undefined } }))
  zip.file('device.json', JSON.stringify({ deviceId: d.deviceId, name: d.settings.deviceName || 'Устройство', at: Date.now() }))
  if (withMedia) for (const m of d.media) {
    const b = await getBlob(m.id); if (b) zip.file(`media/${m.id}`, b)
    const t = await getBlob(m.id + ':thumb'); if (t) zip.file(`media/${m.id}.thumb`, t)
  }
  return encryptBlob(await zip.generateAsync({ type: 'blob' }), key)
}

async function applyPackage(blob: Blob, key: string) {
  const zip = await JSZip.loadAsync(await decryptBlob(blob, key))
  const remote = normalize(JSON.parse(await zip.file('data.json')!.async('string')))
  const dev = JSON.parse((await zip.file('device.json')?.async('string')) || '{}')
  for (const name of Object.keys(zip.files)) {
    const m = name.match(/^media\/(.+?)(\.thumb)?$/)
    if (!m) continue
    const id = m[1] + (m[2] ? ':thumb' : '')
    if (!(await getBlob(id))) await putBlob(id, await zip.file(name)!.async('blob'))
  }
  const st = useStore.getState()
  const merged = mergeData(pickData(st), remote, st.settings.sync?.lastSync || 0)
  st.replaceData(merged)
  return dev as { deviceId?: string; name?: string; at?: number }
}

/* ---------- Ручной обмен файлом (телефон ↔ ПК через мессенджер, флешку, AirDrop) ---------- */
export async function exportSyncFile() {
  const key = getSyncKey(); if (!key) throw new Error('Сначала создай или введи ключ аккаунта')
  const st = useStore.getState()
  download(`AFTHORMIS-${dayKey()}.afsync`, await buildPackage(key, st.settings.sync?.withMedia ?? true))
}
export async function importSyncFile(f: File) {
  const key = getSyncKey(); if (!key) throw new Error('Сначала введи ключ аккаунта этого профиля')
  const dev = await applyPackage(f, key)
  markSynced()
  return dev
}

const markSynced = () => { const st = useStore.getState(); st.setSettings({ sync: { ...(st.settings.sync || { withMedia: true }), lastSync: Date.now() } }) }

/* ---------- Автосинхронизация через облачную папку (десктоп) ---------- */
let busy = false
export async function syncFolderNow(): Promise<string[]> {
  const st = useStore.getState()
  const folder = st.settings.sync?.folder
  const key = getSyncKey()
  if (!isTauri() || !folder || !key || busy) return []
  busy = true
  const seen: string[] = []
  try {
    const fs = await import('@tauri-apps/plugin-fs')
    if (!(await fs.exists(folder))) await fs.mkdir(folder, { recursive: true })
    const me = st.deviceId
    for (const e of await fs.readDir(folder)) {
      if (!e.isFile || !e.name.endsWith('.afsync') || e.name.includes(me!)) continue
      try {
        const bytes = await fs.readFile(`${folder}/${e.name}`)
        const dev = await applyPackage(new Blob([bytes]), key)
        seen.push(dev.name || e.name)
      } catch (err) { console.warn('sync', e.name, err) }
    }
    const pkg = await buildPackage(key, useStore.getState().settings.sync?.withMedia ?? true)
    await fs.writeFile(`${folder}/AFTHORMIS-${me}.afsync`, new Uint8Array(await pkg.arrayBuffer()))
    markSynced()
  } finally { busy = false }
  return seen
}

let timer: any
export function startAutoSync() {
  clearInterval(timer)
  if (!isTauri()) return
  timer = setInterval(() => syncFolderNow().catch(console.warn), 3 * 60_000)
  setTimeout(() => syncFolderNow().catch(console.warn), 8000)
}
