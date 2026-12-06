import type { AppData, Project, Task, Entity, Skill, ID } from './types'
import { dayKey, addDays, streak, taskHeat, heatRank, levelFromXp, sessionsByDay, fmtHours } from './util'

export function projectTasks(d: AppData, pid: ID) { return d.tasks.filter(t => t.projectId === pid) }

export function entityProgress(e: Entity) {
  if (!e.checklist.length) return 0
  return Math.round((e.checklist.filter(c => c.done).length / e.checklist.length) * 100)
}

export function milestoneProgress(d: AppData, p: Project, mid: ID) {
  const m = p.milestones.find(x => x.id === mid)
  if (m?.manualProgress != null) return m.manualProgress
  const ts = d.tasks.filter(t => t.milestoneId === mid)
  if (!ts.length) return 0
  const w = (t: Task) => (t.priority === 'critical' ? 3 : t.priority === 'high' ? 2 : 1)
  const tot = ts.reduce((a, t) => a + w(t), 0)
  const done = ts.reduce((a, t) => a + (t.status === 'done' ? w(t) : t.status === 'review' ? w(t) * 0.7 : t.status === 'doing' ? w(t) * 0.35 : 0), 0)
  return Math.round((done / tot) * 100)
}

export function projectProgress(d: AppData, p: Project) {
  if (p.milestones.length && d.tasks.some(t => t.projectId === p.id && t.milestoneId)) {
    const vals = p.milestones.map(m => milestoneProgress(d, p, m.id))
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
  }
  const ts = projectTasks(d, p.id)
  if (!ts.length) return 0
  return Math.round((ts.filter(t => t.status === 'done').length / ts.length) * 100)
}

export function projectMs(d: AppData, pid: ID, sinceDays?: number) {
  const from = sinceDays ? Date.now() - sinceDays * 864e5 : 0
  return d.sessions.filter(s => s.projectId === pid && s.start >= from).reduce((a, s) => a + s.activeMs, 0)
}

export function lastPlayed(d: AppData, pid: ID) {
  const s = d.sessions.filter(x => x.projectId === pid).sort((a, b) => b.end - a.end)[0]
  return s?.end
}

export function totalMs(d: AppData, sinceDays?: number) {
  const from = sinceDays ? Date.now() - sinceDays * 864e5 : 0
  return d.sessions.filter(s => s.start >= from).reduce((a, s) => a + s.activeMs, 0)
}

export function todayMs(d: AppData) {
  const k = dayKey()
  return d.sessions.filter(s => dayKey(s.start) === k).reduce((a, s) => a + s.activeMs, 0)
}

export function activeDays(d: AppData) {
  const set = new Set<string>()
  for (const s of d.sessions) set.add(dayKey(s.start))
  for (const t of d.tasks) if (t.doneAt && t.history.length > 1) set.add(dayKey(t.doneAt))
  for (const j of d.journal) set.add(j.date)
  return set
}

export function streaks(d: AppData) { return streak(activeDays(d)) }

export function hotTasks(d: AppData, limit = 99) {
  return d.tasks
    .map(t => ({ t, h: taskHeat(t) }))
    .filter(x => x.h !== 'none')
    .sort((a, b) => heatRank[b.h] - heatRank[a.h] || (a.t.due || '').localeCompare(b.t.due || ''))
    .slice(0, limit)
}

export function skillXp(d: AppData, s: Skill) {
  const hours = d.sessions.filter(x => s.projectIds.includes(x.projectId)).reduce((a, x) => a + x.activeMs, 0) / 36e5
  const cats = s.categories || []
  const tasks = d.tasks.filter(t => t.status === 'done' && cats.includes(t.category) && t.history.length > 1).length
  const results = d.results.filter(r => r.skillId === s.id).length
  const prac = (d.practice || []).filter(p => p.skillId === s.id).reduce((a, p) => a + p.minutes, 0) / 60
  const learned = (d.learning || []).filter(l => l.skillId === s.id && l.done).length
  return Math.round(s.xp + (hours + prac) * 60 + tasks * 25 + results * 40 + learned * 80)
}

export function devLevel(d: AppData) {
  const xp = d.skills.reduce((a, s) => a + skillXp(d, s), 0)
    + d.journal.length * 15 + d.media.length * 5 + Object.keys(d.achievements).length * 50
  return { xp, ...levelFromXp(xp / 2) }
}

export function weekSeries(d: AppData, days = 7) {
  const map = sessionsByDay(d.sessions, days + 1)
  const out: { key: string; ms: number; done: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(addDays(new Date(), -i))
    out.push({ key: k, ms: map.get(k) || 0, done: d.tasks.filter(t => t.doneAt && dayKey(t.doneAt) === k && t.history.length > 1).length })
  }
  return out
}

/* ---------------- Достижения ---------------- */
export interface AchDef { id: string; title: string; text: string; icon: string; tier: 'bronze' | 'silver' | 'gold' | 'mythic'; test: (d: AppData) => boolean }

const doneCount = (d: AppData) => d.tasks.filter(t => t.status === 'done' && t.history.length > 1).length
const hrs = (d: AppData) => totalMs(d) / 36e5

export const ACHIEVEMENTS: AchDef[] = [
  { id: 'first-blood', title: 'Первая кровь', text: 'Закрой первую задачу в хабе', icon: 'Sword', tier: 'bronze', test: d => doneCount(d) >= 1 },
  { id: 'combo-10', title: 'Комбо x10', text: '10 закрытых задач', icon: 'Zap', tier: 'bronze', test: d => doneCount(d) >= 10 },
  { id: 'barrage-50', title: 'Барраж', text: '50 закрытых задач', icon: 'Flame', tier: 'silver', test: d => doneCount(d) >= 50 },
  { id: 'ultimate-150', title: 'Ульта заряжена', text: '150 закрытых задач', icon: 'Crown', tier: 'gold', test: d => doneCount(d) >= 150 },
  { id: 'focus-1', title: 'В зоне', text: 'Первая фокус-сессия', icon: 'Timer', tier: 'bronze', test: d => d.sessions.length >= 1 },
  { id: 'hours-10', title: '10 часов в деле', text: 'Наработай 10 часов', icon: 'Hourglass', tier: 'bronze', test: d => hrs(d) >= 10 },
  { id: 'hours-50', title: 'Ветеран Studio', text: '50 часов работы', icon: 'Shield', tier: 'silver', test: d => hrs(d) >= 50 },
  { id: 'hours-200', title: 'Мастер мультивселенной', text: '200 часов работы', icon: 'Gem', tier: 'gold', test: d => hrs(d) >= 200 },
  { id: 'hours-1000', title: '1000 часов', text: 'Как в Стиме, только полезнее', icon: 'Infinity', tier: 'mythic', test: d => hrs(d) >= 1000 },
  { id: 'streak-3', title: 'Разогрев', text: '3 дня подряд с прогрессом', icon: 'Flame', tier: 'bronze', test: d => streaks(d).best >= 3 },
  { id: 'streak-7', title: 'Неделя без пропусков', text: 'Серия 7 дней', icon: 'CalendarCheck', tier: 'silver', test: d => streaks(d).best >= 7 },
  { id: 'streak-30', title: 'Железная воля', text: 'Серия 30 дней', icon: 'Mountain', tier: 'gold', test: d => streaks(d).best >= 30 },
  { id: 'shutter', title: 'Фотограф', text: 'Сохрани первый скрин прогресса', icon: 'Camera', tier: 'bronze', test: d => d.media.filter(m => !m.hidden).length >= 1 },
  { id: 'archive-25', title: 'Архивариус', text: '25 медиа в галерее', icon: 'Images', tier: 'silver', test: d => d.media.filter(m => !m.hidden).length >= 25 },
  { id: 'journal-7', title: 'Летописец', text: '7 записей в журнале', icon: 'BookMarked', tier: 'bronze', test: d => d.journal.length >= 7 },
  { id: 'journal-30', title: 'Хроники проекта', text: '30 записей в журнале', icon: 'ScrollText', tier: 'silver', test: d => d.journal.length >= 30 },
  { id: 'hero-done', title: 'Герой готов', text: 'Полностью закончи персонажа', icon: 'UserCheck', tier: 'silver', test: d => d.entities.some(e => e.kind === 'character' && e.checklist.length > 0 && e.checklist.every(c => c.done)) },
  { id: 'roster-10', title: 'Ростер собран', text: '10 персонажей готовы полностью', icon: 'Users', tier: 'mythic', test: d => d.entities.filter(e => e.kind === 'character' && e.checklist.length > 0 && e.checklist.every(c => c.done)).length >= 10 },
  { id: 'milestone', title: 'Этап пройден', text: 'Доведи этап роадмапа до 100%', icon: 'Flag', tier: 'silver', test: d => d.projects.some(p => p.milestones.some(m => milestoneProgress(d, p, m.id) >= 100 && d.tasks.some(t => t.milestoneId === m.id && t.history.length > 1 && t.status === 'done'))) },
  { id: 'inbox-zero', title: 'Inbox Zero', text: 'Разбери все быстрые заметки (мин. 5)', icon: 'Inbox', tier: 'bronze', test: d => d.notes.length >= 5 && d.notes.every(n => n.processed) },
  { id: 'night-owl', title: 'Ночная сова', text: 'Сессия после 2 ночи', icon: 'Moon', tier: 'bronze', test: d => d.sessions.some(s => { const h = new Date(s.end).getHours(); return h >= 2 && h < 5 }) },
  { id: 'early-bird', title: 'Ранняя пташка', text: 'Начни работу до 8 утра', icon: 'Sunrise', tier: 'bronze', test: d => d.sessions.some(s => new Date(s.start).getHours() < 8 && new Date(s.start).getHours() >= 5) },
  { id: 'deadline-save', title: 'На последней секунде', text: 'Закрой горящую задачу в день дедлайна', icon: 'AlarmClock', tier: 'bronze', test: d => d.tasks.some(t => t.due && t.doneAt && dayKey(t.doneAt) === t.due) },
  { id: 'planner', title: 'Стратег', text: 'Заполни план на месяц и подведи итог', icon: 'Map', tier: 'silver', test: d => d.plans.some(p => p.scope === 'month' && p.goals.length >= 3 && p.result.length > 10) },
  { id: 'polymath', title: 'Мультикласс', text: 'Работай над 3 проектами за неделю', icon: 'Layers', tier: 'silver', test: d => new Set(d.sessions.filter(s => s.start > Date.now() - 7 * 864e5).map(s => s.projectId)).size >= 3 },
  { id: 'deep-work', title: 'Глубокое погружение', text: 'Сессия 3+ часа активного времени', icon: 'Waves', tier: 'silver', test: d => d.sessions.some(s => s.activeMs >= 3 * 36e5) },
  { id: 'memory-keeper', title: 'Хранитель памяти', text: 'Запиши итог прошедшего события', icon: 'BookMarked', tier: 'bronze', test: d => (d.memories || []).length >= 1 },
  { id: 'chronicle-25', title: 'Летопись жизни', text: '25 воспоминаний', icon: 'ScrollText', tier: 'gold', test: d => (d.memories || []).length >= 25 },
  { id: 'routine', title: 'Режим дня', text: 'Создай 5 повторяющихся событий', icon: 'CalendarCheck', tier: 'bronze', test: d => (d.events || []).filter(e => e.recurrence.freq !== 'none').length >= 5 },
  { id: 'mood-tracker', title: 'Чувствую себя', text: 'Отметь настроение 3 раза за день', icon: 'Heart', tier: 'bronze', test: d => d.journal.some(j => (j.moodLog || []).length >= 3) },
  { id: 'inner-voice', title: 'Внутренний голос', text: '20 сообщений в диалогах с собой', icon: 'Brain', tier: 'silver', test: d => (d.chats || []).reduce((a, c) => a + c.messages.length, 0) >= 20 },
  { id: 'rest-master', title: 'Умею отдыхать', text: 'Сессия, где перерывы — 15–30% времени', icon: 'Coffee', tier: 'bronze', test: d => d.sessions.some(s => s.activeMs > 36e5 && s.breakMs / (s.activeMs + s.breakMs) >= 0.15 && s.breakMs / (s.activeMs + s.breakMs) <= 0.3) },
]

export const tierColor = { bronze: '#C98A4B', silver: '#C9D1E0', gold: '#D4AF37', mythic: '#B57BFF' }

/* ---------------- Отчёты ---------------- */
export function remainingReport(d: AppData, p: Project, milestoneMatch?: string) {
  const ms = milestoneMatch ? p.milestones.filter(m => m.title.toLowerCase().includes(milestoneMatch.toLowerCase())) : p.milestones
  const targetIdx = ms.length ? Math.max(...ms.map(m => m.order)) : p.milestones.length - 1
  const scope = p.milestones.filter(m => m.order <= targetIdx)
  const lines: string[] = [`# ${p.short}: что осталось${milestoneMatch && ms[0] ? ` до «${ms[0].title}»` : ''}`]
  let left = 0
  for (const m of scope) {
    const open = d.tasks.filter(t => t.milestoneId === m.id && t.status !== 'done')
    left += open.length
    lines.push(`\n## ${m.title} — ${milestoneProgress(d, p, m.id)}%`)
    if (!open.length) lines.push('- всё закрыто ✓')
    for (const t of open) lines.push(`- [ ] ${t.title}${t.due ? ` (до ${t.due})` : ''}${t.priority === 'high' || t.priority === 'critical' ? ' ⚑' : ''}`)
  }
  const chars = d.entities.filter(e => e.projectId === p.id && e.kind === 'character')
  if (chars.length) {
    lines.push('\n## Персонажи')
    for (const e of chars) {
      const miss = e.checklist.filter(c => !c.done).map(c => c.text)
      lines.push(`- ${e.name} — ${entityProgress(e)}%${miss.length ? ` · не хватает: ${miss.join(', ')}` : ' ✓'}`)
    }
  }
  lines.splice(1, 0, `\nОткрытых задач: **${left}**. Общий прогресс проекта: **${projectProgress(d, p)}%**.`)
  return lines.join('\n')
}

export function weeklyReport(d: AppData) {
  const from = Date.now() - 7 * 864e5
  const done = d.tasks.filter(t => t.doneAt && t.doneAt >= from && t.history.length > 1)
  const lines = [`# Отчёт за 7 дней`, `\nРабота: **${fmtHours(totalMs(d, 7))}**, закрыто задач: **${done.length}**, записей в журнале: **${d.journal.filter(j => j.createdAt >= from).length}**.`]
  for (const p of d.projects) {
    const ms = projectMs(d, p.id, 7)
    const pd = done.filter(t => t.projectId === p.id)
    if (!ms && !pd.length) continue
    lines.push(`\n## ${p.name} — ${fmtHours(ms)}`)
    for (const t of pd) lines.push(`- ✓ ${t.title}`)
  }
  const hot = hotTasks(d, 5)
  if (hot.length) { lines.push('\n## Горит'); for (const { t } of hot) lines.push(`- 🔥 ${t.title}${t.due ? ` (до ${t.due})` : ''}`) }
  return lines.join('\n')
}
