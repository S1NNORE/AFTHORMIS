import { useStore, pickData } from './store'
import { normalize } from './empty'
import { dayKey } from './util'
import { isTauri } from './bridge'

/* Автоматические резервные копии: раз в день снимок всех данных (без медиа).
   Браузер/телефон — последние 14 дней в памяти устройства.
   ПК — ещё и файлами в папке данных: backups/ГГГГ-ММ-ДД.json (последние 60). */
const DB = 'afthormis-backups', ST = 'snaps', KEEP = 14
let dbp: Promise<IDBDatabase> | null = null
const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }))
const req = <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => db().then(d => new Promise<T>((res, rej) => { const r = fn(d.transaction(ST, mode).objectStore(ST)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }))

export async function listBackups(): Promise<{ key: string; size: number }[]> {
  const keys = (await req<IDBValidKey[]>('readonly', s => s.getAllKeys())) as string[]
  const out = []
  for (const k of keys.sort().reverse()) { const v = await req<string>('readonly', s => s.get(k)); out.push({ key: k, size: v?.length || 0 }) }
  return out
}

export async function snapshot(force = false) {
  const k = dayKey()
  const st = useStore.getState()
  if (!st.settings.onboarded && !st.projects.length) return
  const existing = await req<string | undefined>('readonly', s => s.get(k))
  if (existing && !force) return
  const json = JSON.stringify({ ...pickData(st), settings: { ...st.settings, lock: undefined } })
  await req('readwrite', s => s.put(json, k))
  const keys = ((await req<IDBValidKey[]>('readonly', s => s.getAllKeys())) as string[]).sort()
  for (const old of keys.slice(0, Math.max(0, keys.length - KEEP))) await req('readwrite', s => s.delete(old))
  if (isTauri() && st.settings.dataFolder) {
    try {
      const fs = await import('@tauri-apps/plugin-fs')
      const dir = st.settings.dataFolder + '/backups'
      if (!(await fs.exists(dir))) await fs.mkdir(dir, { recursive: true })
      await fs.writeTextFile(`${dir}/${k}.json`, json)
      const files = (await fs.readDir(dir)).filter(e => e.name.endsWith('.json')).map(e => e.name).sort()
      for (const f of files.slice(0, Math.max(0, files.length - 60))) await fs.remove(`${dir}/${f}`).catch(() => {})
    } catch (e) { console.warn('backup file', e) }
  }
}

export async function restoreBackup(key: string) {
  const json = await req<string>('readonly', s => s.get(key))
  if (!json) throw new Error('Копия не найдена')
  const st = useStore.getState()
  const keep = st.settings
  const d = normalize(JSON.parse(json))
  st.replaceData({ ...d, settings: { ...d.settings, lock: keep.lock, sync: keep.sync, dataFolder: keep.dataFolder } })
}

export function startBackups() {
  setTimeout(() => snapshot().catch(() => {}), 15_000)
  setInterval(() => snapshot().catch(() => {}), 60 * 60_000)
}
