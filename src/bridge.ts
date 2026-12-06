import JSZip from 'jszip'
import { useStore, pickData } from './store'
import type { AppData } from './types'
import { buildContext, CLAUDE_MD, applyOps, parseOps } from './assistant'
import { getBlob, putBlob } from './media'
import { download, dayKey, fmtHours } from './util'
import { encryptBlob, decryptBlob, isEncrypted } from './crypto'
import { normalize } from './empty'
import { entityProgress, projectMs, projectProgress } from './derived'

export const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

/* ---------------- Tauri: папка данных и мост с Claude Code ---------------- */
let writeTimer: any
let started = false

export async function defaultDataFolder() {
  const { documentDir, join } = await import('@tauri-apps/api/path')
  return join(await documentDir(), 'AFTHORMIS')
}

export async function pickFolder(): Promise<string | undefined> {
  if (!isTauri()) return
  const { open } = await import('@tauri-apps/plugin-dialog')
  const r = await open({ directory: true, multiple: false, title: 'Папка данных AFTHORMIS' })
  return typeof r === 'string' ? r : undefined
}

async function ensureFolder(dir: string) {
  const fs = await import('@tauri-apps/plugin-fs')
  for (const sub of ['', '/inbox', '/inbox/processed', '/export', '/media'])
    if (!(await fs.exists(dir + sub))) await fs.mkdir(dir + sub, { recursive: true })
  if (!(await fs.exists(dir + '/CLAUDE.md'))) await fs.writeTextFile(dir + '/CLAUDE.md', CLAUDE_MD)
}

async function writeSnapshot() {
  const s = useStore.getState()
  const dir = s.settings.dataFolder
  if (!dir) return
  const fs = await import('@tauri-apps/plugin-fs')
  const d = pickData(s)
  await fs.writeTextFile(dir + '/afthormis.json', JSON.stringify(d, null, 1))
  await fs.writeTextFile(dir + '/AFTHORMIS_CONTEXT.md', buildContext(d))
}

async function pollInbox() {
  const dir = useStore.getState().settings.dataFolder
  if (!dir) return
  const fs = await import('@tauri-apps/plugin-fs')
  const entries = await fs.readDir(dir + '/inbox')
  for (const e of entries) {
    if (!e.isFile || !e.name.endsWith('.json')) continue
    const p = `${dir}/inbox/${e.name}`
    try {
      const { ok, log } = applyOps(parseOps(await fs.readTextFile(p)))
      useStore.getState().toast({ title: `Claude: применено ${ok} изм.`, text: log.slice(0, 4).join(' · '), icon: 'Bot' })
      useStore.getState().log(`Claude обновил данные (${ok})`, undefined, 'Bot')
    } catch (err: any) {
      useStore.getState().toast({ title: 'Ошибка в файле от Claude', text: `${e.name}: ${err.message}`, kind: 'warn' })
    }
    await fs.rename(p, `${dir}/inbox/processed/${Date.now()}-${e.name}`)
  }
}

export async function initTauri() {
  if (!isTauri() || started) return
  started = true
  const st = useStore.getState()
  if (!st.settings.dataFolder) st.setSettings({ dataFolder: await defaultDataFolder() })
  try { await ensureFolder(useStore.getState().settings.dataFolder!) } catch (e) { console.warn(e) }
  writeSnapshot().catch(console.warn)
  useStore.subscribe((s, prev) => {
    if (s.tasks === prev.tasks && s.entities === prev.entities && s.journal === prev.journal && s.projects === prev.projects
      && s.sessions === prev.sessions && s.notes === prev.notes && s.plans === prev.plans && s.settings === prev.settings) return
    clearTimeout(writeTimer)
    writeTimer = setTimeout(() => writeSnapshot().catch(console.warn), 1200)
  })
  setInterval(() => pollInbox().catch(() => {}), 4000)
  try {
    const n = await import('@tauri-apps/plugin-notification')
    if (!(await n.isPermissionGranted())) await n.requestPermission()
  } catch {}
}

export async function changeDataFolder(dir: string) {
  useStore.getState().setSettings({ dataFolder: dir })
  await ensureFolder(dir)
  await writeSnapshot()
}

/** Системный простой (Windows) — сколько мс не трогали мышь и клавиатуру во всей системе */
export async function systemIdleMs(): Promise<number | null> {
  if (!isTauri()) return null
  try { const { invoke } = await import('@tauri-apps/api/core'); return await invoke<number>('idle_ms') } catch { return null }
}

export async function notify(title: string, body: string) {
  if (isTauri()) {
    try { const n = await import('@tauri-apps/plugin-notification'); n.sendNotification({ title, body }); return } catch {}
  }
  if ('Notification' in window) {
    if (Notification.permission === 'default') await Notification.requestPermission()
    if (Notification.permission === 'granted') new Notification(title, { body })
  }
}

/* ---------------- Экспорт / импорт ---------------- */
const safe = (s: string) => s.replace(/[\\/:*?"<>|#^[\]]/g, '').trim() || 'без названия'

export function toMarkdownFiles(d: AppData): Record<string, string> {
  const files: Record<string, string> = {}
  for (const p of d.projects) {
    const base = `AFTHORMIS/${safe(p.name)}`
    const L = [`---`, `проект: ${p.short}`, `прогресс: ${projectProgress(d, p)}`, `часы: ${(projectMs(d, p.id) / 36e5).toFixed(1)}`, `---`, `# ${p.name}`, p.description, '']
    if (p.objective) L.push(`> [!goal] ${p.objective}\n> ${p.objectiveNote || ''}\n`)
    for (const m of p.milestones) {
      L.push(`## ${m.title}`)
      for (const t of d.tasks.filter(t => t.milestoneId === m.id))
        L.push(`- [${t.status === 'done' ? 'x' : ' '}] ${t.title}${t.due ? ` 📅 ${t.due}` : ''}${t.doneAt ? ` ✅ ${dayKey(t.doneAt)}` : ''}`)
      L.push('')
    }
    const loose = d.tasks.filter(t => t.projectId === p.id && !t.milestoneId)
    if (loose.length) { L.push('## Прочее'); for (const t of loose) L.push(`- [${t.status === 'done' ? 'x' : ' '}] ${t.title}${t.due ? ` 📅 ${t.due}` : ''}`) }
    files[`${base}/${safe(p.name)}.md`] = L.join('\n')
    for (const e of d.entities.filter(e => e.projectId === p.id)) {
      const E = [`# ${e.name}`, `${e.group ? `Группа: ${e.group}  \n` : ''}Готовность: ${entityProgress(e)}%`, '', e.note || '', '', ...e.checklist.map(c => `- [${c.done ? 'x' : ' '}] ${c.text}`), '', '## История']
      for (const t of d.tasks.filter(t => t.entityId === e.id)) E.push(`- [${t.status === 'done' ? 'x' : ' '}] ${t.title}`)
      for (const j of d.journal.filter(j => j.linkedEntityIds.includes(e.id))) E.push(`- [[${j.date}]] ${j.done.split('\n')[0]}`)
      files[`${base}/${e.kind === 'character' ? 'Персонажи' : 'Системы'}/${safe(e.name)}.md`] = E.join('\n')
    }
  }
  for (const j of d.journal) {
    files[`AFTHORMIS/Журнал/${j.date}.md`] = [
      '---', `самоощущение: "${j.mood}"`, `желание действовать: ${j.drive}`, `слово дня: ${j.wordOfDay}`, `событие дня: ${j.eventOfDay}`, `date: ${j.date}`, '---',
      '# Что сделал', j.done, '# Проблемы', j.problems, '# Решения', j.decisions, '# Дальше', j.next, '# Идеи', j.ideas,
      '', 'Связано: ' + [...j.linkedProjectIds.map(id => d.projects.find(p => p.id === id)?.name), ...j.linkedEntityIds.map(id => d.entities.find(e => e.id === id)?.name)].filter(Boolean).map(n => `[[${n}]]`).join(', '),
    ].join('\n')
  }
  files['AFTHORMIS/Статистика.md'] = ['# Часы по проектам', ...d.projects.map(p => `- ${p.name}: ${fmtHours(projectMs(d, p.id))}`)].join('\n')
  for (const pl of d.plans) files[`AFTHORMIS/Планы/${pl.key}.md`] = [`# План ${pl.key}`, ...pl.goals.map(g => `- [${g.done ? 'x' : ' '}] ${g.text}`), '', '## Итог', pl.result].join('\n')
  return files
}

export async function exportMarkdownZip() {
  const d = pickData(useStore.getState())
  const zip = new JSZip()
  for (const [p, c] of Object.entries(toMarkdownFiles(d))) zip.file(p, c)
  download(`AFTHORMIS-obsidian-${dayKey()}.zip`, await zip.generateAsync({ type: 'blob' }))
}

export async function exportBackup(withMedia = true, password?: string) {
  const d = pickData(useStore.getState())
  const zip = new JSZip()
  zip.file('afthormis.json', JSON.stringify(d))
  zip.file('AFTHORMIS_CONTEXT.md', buildContext(d))
  zip.file('CLAUDE.md', CLAUDE_MD)
  if (withMedia) for (const m of d.media) {
    const b = await getBlob(m.id); if (b) zip.file(`media/${m.id}`, b)
    const t = await getBlob(m.id + ':thumb'); if (t) zip.file(`media/${m.id}.thumb`, t)
  }
  const blob = await zip.generateAsync({ type: 'blob' })
  if (password) download(`AFTHORMIS-backup-${dayKey()}.afth`, await encryptBlob(blob, password))
  else download(`AFTHORMIS-backup-${dayKey()}.zip`, blob)
}

export async function importBackup(file: File, askPassword?: () => string | null) {
  let data: Blob = file
  if (await isEncrypted(file)) {
    const pw = askPassword?.()
    if (!pw) throw new Error('Нужен пароль от бэкапа')
    data = await decryptBlob(file, pw)
  }
  if (file.name.endsWith('.json')) {
    const d = normalize(JSON.parse(await data.text()))
    d.settings.onboarded = true
    useStore.getState().replaceData(d)
    return
  }
  const zip = await JSZip.loadAsync(data)
  const json = await zip.file('afthormis.json')?.async('string')
  if (!json) throw new Error('В архиве нет afthormis.json')
  const d: AppData = normalize(JSON.parse(json))
  d.settings.onboarded = true
  for (const name of Object.keys(zip.files)) {
    const m = name.match(/^media\/(.+?)(\.thumb)?$/)
    if (!m) continue
    const b = await zip.file(name)!.async('blob')
    await putBlob(m[1] + (m[2] ? ':thumb' : ''), b)
  }
  useStore.getState().replaceData(d)
}
