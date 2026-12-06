import { isTauri } from './bridge'

export const APP_VERSION = __APP_VERSION__
export const REPO = 'S1NNORE/AFTHORMIS'

export interface UpdateInfo { version: string; notes: string; date?: string }
export type Progress = { phase: 'download' | 'install' | 'restart'; got: number; total?: number }

let pending: any = null

/** Проверить GitHub Releases. Возвращает null, если обновлений нет. */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (!isTauri()) return checkWeb()
  const { check } = await import('@tauri-apps/plugin-updater')
  const u = await check()
  if (!u) return null
  pending = u
  return { version: u.version, notes: u.body || '', date: u.date }
}

/** Скачать и установить. Данные пользователя не трогаются — они хранятся отдельно от программы. */
export async function installUpdate(onProgress: (p: Progress) => void) {
  if (!pending) throw new Error('Сначала проверь обновления')
  let got = 0, total: number | undefined
  await pending.downloadAndInstall((e: any) => {
    if (e.event === 'Started') { total = e.data.contentLength; onProgress({ phase: 'download', got: 0, total }) }
    else if (e.event === 'Progress') { got += e.data.chunkLength; onProgress({ phase: 'download', got, total }) }
    else if (e.event === 'Finished') onProgress({ phase: 'install', got, total })
  })
  onProgress({ phase: 'restart', got, total })
  localStorage.setItem('afthormis-just-updated', '1')
  const { relaunch } = await import('@tauri-apps/plugin-process')
  await relaunch()
}

/** В браузерной версии — только сообщаем, что вышла новая (если GitHub доступен) */
async function checkWeb(): Promise<UpdateInfo | null> {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
    if (!r.ok) return null
    const j = await r.json()
    const v = String(j.tag_name || '').replace(/^v/, '')
    return newer(v, APP_VERSION) ? { version: v, notes: j.body || '', date: j.published_at } : null
  } catch { return null }
}

export function newer(a: string, b: string) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return true; if ((pa[i] || 0) < (pb[i] || 0)) return false }
  return false
}
