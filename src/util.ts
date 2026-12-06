import type { Priority, Project, Task, TaskCategory, NoteKind, Entity, Session } from './types'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date | number = new Date()) => {
  const x = typeof d === 'number' ? new Date(d) : d
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
export const isoWeek = (d = new Date()) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const n = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - n)
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  const w = Math.ceil(((+t - +y0) / 864e5 + 1) / 7)
  return `${t.getUTCFullYear()}-W${pad(w)}`
}
export const parseDay = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const MONTHS_N = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']
const WD = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота']
export const fmtDate = (k: string | number) => {
  const d = typeof k === 'number' ? new Date(k) : parseDay(k)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}
export const fmtDateLong = (d = new Date()) => `${WD[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
export const monthName = (i: number) => MONTHS_N[i]
export const fmtTime = (t: number) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }

export const fmtClock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}
export const fmtHours = (ms: number) => {
  const h = ms / 36e5
  if (h < 1) return `${Math.round(ms / 6e4)} мин`
  return `${h < 10 ? h.toFixed(1) : Math.round(h)} ч`
}
export const ago = (t: number) => {
  const s = (Date.now() - t) / 1000
  if (s < 60) return 'только что'
  if (s < 3600) return `${Math.floor(s / 60)} мин назад`
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`
  const d = Math.floor(s / 86400)
  return d === 1 ? 'вчера' : `${d} дн назад`
}

export const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n))

/* ---------- «горящие» задачи ---------- */
export type Heat = 'none' | 'warm' | 'hot' | 'fire' | 'overdue'
export function taskHeat(t: Task, now = new Date()): Heat {
  if (t.status === 'done' || !t.due) return t.priority === 'critical' && t.status !== 'done' ? 'hot' : 'none'
  const due = parseDay(t.due)
  due.setHours(23, 59, 59)
  const h = (+due - +now) / 36e5
  if (h < 0) return 'overdue'
  if (h < 24) return 'fire'
  if (h < 72 || t.priority === 'critical') return 'hot'
  if (h < 24 * 7) return 'warm'
  return 'none'
}
export const heatLabel: Record<Heat, string> = {
  none: '', warm: 'скоро', hot: 'горячо', fire: 'горит!', overdue: 'просрочено',
}
export const heatRank: Record<Heat, number> = { overdue: 5, fire: 4, hot: 3, warm: 2, none: 0 }

export const priorityLabel: Record<Priority, string> = { low: 'Низкий', mid: 'Средний', high: 'Высокий', critical: 'Критичный' }
export const statusLabel = { backlog: 'Бэклог', todo: 'К работе', doing: 'В процессе', review: 'Проверка', done: 'Готово' } as const

/* ---------- Авто-распределение заметок ---------- */
const CAT_RULES: [TaskCategory, RegExp][] = [
  ['Animation', /анимац|аним\b|анимк|переход|риг|rig|anim|keyframe|катсцен/i],
  ['3D Modeling', /модел|blender|блендер|меш|mesh|текстур|uv\b|скульпт|лоупол|ретоп/i],
  ['Visual Effects', /vfx|эффект|партикл|particle|луч|взрыв|свечен|аура|шейдер/i],
  ['Sound Design', /звук|sfx|озвуч|музык|саунд|sound|аудио|реплик/i],
  ['UI/UX', /\bui\b|юай|интерфейс|хотбар|кнопк|меню|окно|hud|ux|иконк|экран итог|табло|панел|плашк/i],
  ['Balance', /баланс|урон|кд\b|кулдаун|cooldown|нерф|бафф|дамаг|хп\b|мана/i],
  ['Testing', /тест|баг|bug|ошибк|краш|плейтест|проверить|фикс|исправ/i],
  ['Marketing', /видео|ютуб|youtube|монтаж|сценар|соц\s?сет|тикток|подписчик|трейлер|превью|реклам|пост\b/i],
  ['Characters', /персонаж|герой|героя|героев|скин|форм[аы]|трансформ|эволюц/i],
  ['Gameplay', /механик|прием|приём|способн|бой|комбо|режим|волн|босс|моб|стейт|блок|рывок|систем|карт[аеу]|лут|магазин|предмет/i],
  ['Study', /учеб|учёб|универ|лекци|экзамен|курс|изучит|выучит|прочитать|книг|туториал/i],
  ['Life', /трениров|спорт|зал|одеться|одежд|сон|здоров|купить|бабк|деньг|друз/i],
]

export function guessCategory(text: string): TaskCategory | undefined {
  for (const [c, re] of CAT_RULES) if (re.test(text)) return c
  return undefined
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
const stem = (w: string) => { const n = norm(w); return n.length > 5 ? n.slice(0, n.length - 2) : n }

export function scoreProject(text: string, p: Project, entities: Entity[]): number {
  const t = norm(text)
  let s = 0
  const words = [p.name, p.short, ...p.keywords]
  for (const w of words) if (w && w.length > 1 && t.includes(stem(w))) s += w === p.short || w === p.name ? 4 : 2
  for (const e of entities) if (e.projectId === p.id && t.includes(stem(e.name))) s += 5
  return s
}

export function guessProject(text: string, projects: Project[], entities: Entity[]): Project | undefined {
  let best: Project | undefined, bs = 0
  for (const p of projects) { const s = scoreProject(text, p, entities); if (s > bs) { bs = s; best = p } }
  return best
}

export function guessEntity(text: string, entities: Entity[], projectId?: ID): Entity | undefined {
  const t = norm(text)
  return entities.filter(e => !projectId || e.projectId === projectId)
    .sort((a, b) => b.name.length - a.name.length)
    .find(e => t.includes(stem(e.name)))
}
type ID = string

export function guessKind(text: string): NoteKind {
  const t = norm(text)
  if (/^(идея|idea)[:\s]|можно было бы|а что если|прикольно было бы|идея/.test(t)) return 'idea'
  if (/^(сегодня|сделал|день|утро|вечер)\b|сегодня я/.test(t)) return 'journal'
  if (/^(сделать|добавить|починить|исправить|доделать|написать|нужно|надо|todo|пусть|переделать|сменить|проверить|купить|снять|выучить)/.test(t) || /- \[ \]/.test(t)) return 'task'
  return text.length < 140 ? 'task' : 'note'
}

export function guessPriority(text: string): Priority {
  const t = norm(text)
  if (/!!!|срочно|критич|asap|горит/.test(t)) return 'critical'
  if (/!!|важно|приоритет|обязательно/.test(t)) return 'high'
  if (/потом|когда-нибудь|не срочно|мелоч/.test(t)) return 'low'
  return 'mid'
}

const WD_RU: Record<string, number> = { 'понедельник': 1, 'вторник': 2, 'сред': 3, 'четверг': 4, 'пятниц': 5, 'суббот': 6, 'воскресень': 0 }
export function guessDue(text: string, now = new Date()): string | undefined {
  const t = norm(text)
  if (/послезавтра/.test(t)) return dayKey(addDays(now, 2))
  if (/завтра/.test(t)) return dayKey(addDays(now, 1))
  if (/сегодня/.test(t)) return dayKey(now)
  if (/на (этой )?неделе/.test(t)) return dayKey(addDays(now, 7 - (now.getDay() || 7)))
  let m = t.match(/через (\d+) (дн|день|дня)/)
  if (m) return dayKey(addDays(now, +m[1]))
  m = t.match(/через (\d+) недел/)
  if (m) return dayKey(addDays(now, +m[1] * 7))
  m = t.match(/(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?/)
  if (m) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : now.getFullYear()
    const d = new Date(y, +m[2] - 1, +m[1])
    if (!m[3] && d < addDays(now, -1)) d.setFullYear(y + 1)
    return dayKey(d)
  }
  for (const k in WD_RU) {
    if (new RegExp(`(до|в|во|к) ${k}`).test(t)) {
      const diff = (WD_RU[k] - now.getDay() + 7) % 7 || 7
      return dayKey(addDays(now, diff))
    }
  }
  return undefined
}

export function cleanTitle(text: string) {
  return text
    .replace(/!!+/g, '')
    .replace(/\b(срочно|завтра|послезавтра|сегодня)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[-*\s]+/, '')
    .trim()
    .replace(/^./, c => c.toUpperCase())
}

/* ---------- Статистика ---------- */
export function sessionsByDay(sessions: Session[], days = 365) {
  const map = new Map<string, number>()
  const from = Date.now() - days * 864e5
  for (const s of sessions) if (s.start >= from) {
    const k = dayKey(s.start)
    map.set(k, (map.get(k) || 0) + s.activeMs)
  }
  return map
}

export function streak(activeDays: Set<string>) {
  let cur = 0
  let d = new Date()
  if (!activeDays.has(dayKey(d))) d = addDays(d, -1)
  while (activeDays.has(dayKey(d))) { cur++; d = addDays(d, -1) }
  const sorted = [...activeDays].sort()
  let best = 0, run = 0, prev: Date | null = null
  for (const k of sorted) {
    const x = parseDay(k)
    run = prev && Math.round((+x - +prev) / 864e5) === 1 ? run + 1 : 1
    best = Math.max(best, run); prev = x
  }
  return { cur, best }
}

export const levelFromXp = (xp: number) => {
  // уровень n требует 100 * n^1.5 суммарно
  let lvl = 1
  while (100 * Math.pow(lvl, 1.5) <= xp) lvl++
  const prev = lvl === 1 ? 0 : 100 * Math.pow(lvl - 1, 1.5)
  const next = 100 * Math.pow(lvl, 1.5)
  return { lvl, progress: (xp - prev) / (next - prev), next: Math.round(next - xp) }
}

export const download = (name: string, data: Blob | string, mime = 'text/plain') => {
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
