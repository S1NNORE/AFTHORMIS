import type { AppData, Task } from './types'
import { dayKey, addDays, parseDay, fmtHours, isoWeek } from './util'
import { ACHIEVEMENTS } from './derived'
import { VIBES_LITE } from './vibes'

/* =====================================================================
   Хроника жизни — единая лента всего, что происходило
   ===================================================================== */
export type TLType = 'work' | 'char' | 'fun' | 'skill' | 'body' | 'idea' | 'mind' | 'memory' | 'media' | 'ach'
export const TL_META: Record<TLType, { label: string; icon: string; color: string }> = {
  work: { label: 'Работа', icon: 'Hammer', color: '#D4AF37' },
  char: { label: 'Персонажи и системы', icon: 'UserCheck', color: '#FF9F43' },
  fun: { label: 'Досуг', icon: 'Popcorn', color: '#F47521' },
  skill: { label: 'Навыки', icon: 'GraduationCap', color: '#5FD3A3' },
  body: { label: 'Тело', icon: 'Dumbbell', color: '#FF5C5C' },
  idea: { label: 'Идеи', icon: 'Lightbulb', color: '#FFD166' },
  mind: { label: 'Мысли', icon: 'NotebookPen', color: '#9B7BFF' },
  memory: { label: 'Память', icon: 'BookMarked', color: '#B57BFF' },
  media: { label: 'Скриншоты', icon: 'Camera', color: '#4FA8FF' },
  ach: { label: 'Достижения', icon: 'Trophy', color: '#F1D27A' },
}
export interface TLEvent { id: string; at: number; type: TLType; title: string; sub?: string; route?: [string, Record<string, string>?]; media?: string; big?: boolean }

const noon = (k: string) => +parseDay(k) + 12 * 36e5
const real = (t: Task) => t.history.length > 1 || !t.history.some(h => h.text === 'Импортировано из Obsidian')

export function timeline(d: AppData): TLEvent[] {
  const E: TLEvent[] = []
  const proj = (id?: string) => d.projects.find(p => p.id === id)
  for (const p of d.projects) E.push({ id: 'p' + p.id, at: p.createdAt, type: 'work', title: `Начат проект «${p.name}»`, big: true, route: ['project', { id: p.id }] })
  for (const t of d.tasks) {
    if (t.status === 'done' && t.doneAt && real(t)) E.push({ id: 't' + t.id, at: t.doneAt, type: 'work', title: t.title, sub: `${proj(t.projectId)?.short || ''} · ${t.category}`, route: ['task', { id: t.id }], big: t.priority === 'critical' || t.priority === 'high' })
    const started = t.history.find(h => /→ В процессе/.test(h.text))
    if (started) E.push({ id: 'ts' + t.id, at: started.at, type: 'work', title: `Начал: ${t.title}`, sub: proj(t.projectId)?.short, route: ['task', { id: t.id }] })
  }
  for (const e of d.entities) {
    for (const c of e.checklist) if (c.done && c.doneAt && c.doneAt - e.createdAt > 60_000) E.push({ id: 'c' + c.id, at: c.doneAt, type: 'char', title: `${e.name}: ${c.text} — готово`, route: ['entity', { id: e.id }] })
    if (e.checklist.length && e.checklist.every(c => c.done)) { const last = Math.max(...e.checklist.map(c => c.doneAt || 0)); if (last) E.push({ id: 'cf' + e.id, at: last, type: 'char', title: `${e.name} полностью готов`, big: true, route: ['entity', { id: e.id }] }) }
  }
  for (const t of d.titles) {
    if (t.startedAt) E.push({ id: 'fs' + t.id, at: noon(t.startedAt), type: 'fun', title: `Начал: ${t.name}`, sub: t.kind, route: ['title', { id: t.id }] })
    if (t.finishedAt) E.push({ id: 'ff' + t.id, at: noon(t.finishedAt), type: 'fun', title: `Завершил: ${t.name}`, sub: [t.rating ? `${t.rating}/10` : '', t.vibe ? VIBES_LITE[t.vibe] : ''].filter(Boolean).join(' · '), big: (t.rating || 0) >= 9, route: ['title', { id: t.id }], media: t.cover })
    for (const i of t.ideas) E.push({ id: 'fi' + i.id, at: i.at, type: 'idea', title: i.text, sub: `из «${t.name}»`, route: ['title', { id: t.id }] })
  }
  for (const l of d.learning) if (l.done) E.push({ id: 'l' + l.id, at: l.createdAt, type: 'skill', title: `Изучил: ${l.title}`, sub: d.skills.find(s => s.id === l.skillId)?.name, route: ['skills'] })
  for (const s of d.skills) { const first = d.practice.filter(p => p.skillId === s.id).sort((a, b) => a.at - b.at)[0]; if (first) E.push({ id: 'sk' + s.id, at: first.at, type: 'skill', title: `Начал практиковать: ${s.name}`, big: true, route: ['skills'] }) }
  for (const r of d.results) E.push({ id: 'r' + r.id, at: noon(r.date), type: 'skill', title: r.title, sub: r.value != null ? `${r.value} ${r.unit || ''}` : undefined, big: true, route: ['skills'] })
  for (const w of d.workouts) E.push({ id: 'w' + w.id, at: w.start || noon(w.date), type: 'body', title: `Тренировка: ${w.type}`, sub: `${w.minutes} мин · ${w.exercises.length} упр.`, route: ['body', { tab: 'workouts' }] })
  for (const p of d.prs) E.push({ id: 'pr' + p.id, at: noon(p.date), type: 'body', title: `Рекорд: ${p.name} — ${p.value}`, sub: p.story || (p.prev ? `было ${p.prev}` : undefined), big: true, route: ['body', { tab: 'records' }] })
  for (const n of d.notes) if (n.kind === 'idea') E.push({ id: 'n' + n.id, at: n.createdAt, type: 'idea', title: n.text.slice(0, 140), sub: d.projects.find(p => p.id === n.projectId)?.short, route: ['inbox'] })
  for (const j of d.journal) {
    if (j.wordOfDay || j.eventOfDay) E.push({ id: 'j' + j.id, at: noon(j.date), type: 'mind', title: j.eventOfDay || j.wordOfDay, sub: j.wordOfDay && j.eventOfDay ? `слово дня: ${j.wordOfDay}` : `настроение ${j.mood}`, route: ['mind', { tab: 'diary', date: j.date }] })
    for (const line of (j.ideas || '').split('\n').map(x => x.trim()).filter(Boolean)) E.push({ id: 'ji' + j.id + line.slice(0, 12), at: noon(j.date) + 1, type: 'idea', title: line, route: ['mind', { tab: 'diary', date: j.date }] })
  }
  for (const m of d.memories) E.push({ id: 'm' + m.id, at: noon(m.date), type: 'memory', title: m.title, sub: m.summary.slice(0, 120), big: (m.rating || 0) >= 4, media: m.mediaIds[0], route: ['mind', { tab: 'memory' }] })
  for (const m of d.media) if (!m.hidden) E.push({ id: 'md' + m.id, at: noon(m.takenAt), type: 'media', title: m.caption || m.name, sub: proj(m.projectId)?.short, media: m.id, route: ['gallery', { open: m.id }] })
  for (const [id, at] of Object.entries(d.achievements)) { const a = ACHIEVEMENTS.find(x => x.id === id); if (a) E.push({ id: 'a' + id, at, type: 'ach', title: `Достижение «${a.title}»`, sub: a.text, route: ['trophies'] }) }
  return E.sort((a, b) => b.at - a.at)
}

/* =====================================================================
   Разбор недели
   ===================================================================== */
export function weekBounds(offset = 0) {
  const now = new Date()
  const mon = addDays(now, -((now.getDay() + 6) % 7) + offset * 7)
  mon.setHours(0, 0, 0, 0)
  return { from: +mon, to: +addDays(mon, 7), key: isoWeek(mon), mon }
}

export function weekReview(d: AppData, offset = 0) {
  const { from, to, key, mon } = weekBounds(offset)
  const inW = (t?: number) => !!t && t >= from && t < to
  const inWD = (k: string) => inW(noon(k))
  const sess = d.sessions.filter(s => inW(s.start))
  const totalMs = sess.reduce((a, s) => a + s.activeMs, 0)
  const byProject = d.projects.map(p => ({ p, ms: sess.filter(s => s.projectId === p.id).reduce((a, s) => a + s.activeMs, 0), done: d.tasks.filter(t => t.projectId === p.id && inW(t.doneAt) && real(t)).length })).filter(x => x.ms || x.done).sort((a, b) => b.ms - a.ms)
  const done = d.tasks.filter(t => inW(t.doneAt) && real(t))
  const charsDone = d.entities.flatMap(e => e.checklist.filter(c => inW(c.doneAt) && c.doneAt! - e.createdAt > 60_000).map(c => `${e.name}: ${c.text}`))
  // откладывается: срок сдвигали, или висит «в процессе» больше недели, или просрочено
  const postponed = d.tasks.filter(t => t.status !== 'done').map(t => {
    const moves = t.history.filter(h => h.text.startsWith('Срок:')).length
    const doingSince = [...t.history].reverse().find(h => /→ В процессе/.test(h.text))?.at
    const overdue = t.due && t.due < dayKey()
    const stale = doingSince && Date.now() - doingSince > 7 * 864e5
    const why = [moves > 1 && `срок переносил ${moves} раз`, overdue && 'просрочено', stale && 'больше недели «в процессе»'].filter(Boolean) as string[]
    return { t, why, score: moves * 2 + (overdue ? 3 : 0) + (stale ? 2 : 0) }
  }).filter(x => x.why.length).sort((a, b) => b.score - a.score).slice(0, 8)
  const J = d.journal.filter(j => inWD(j.date)).sort((a, b) => a.date.localeCompare(b.date))
  const moods = J.map(j => j.mood)
  const avgMood = moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : undefined
  const bestDay = J.slice().sort((a, b) => b.mood - a.mood)[0]
  const worstDay = J.slice().sort((a, b) => a.mood - b.mood)[0]
  const problems = J.flatMap(j => (j.problems || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => ({ date: j.date, text: x })))
  const joys = [
    ...J.flatMap(j => (j.gratitude || '').split('\n').map(x => x.trim()).filter(Boolean)),
    ...d.titles.flatMap(t => t.log.filter(l => inW(l.at) && (l.vibe === 'cinema' || l.vibe === 'peak' || l.vibe === 'great')).map(l => `${t.name} — ${VIBES_LITE[l.vibe!]}`)),
    ...d.prs.filter(p => inWD(p.date)).map(p => `Рекорд: ${p.name} ${p.value}`),
    ...d.memories.filter(m => inWD(m.date) && (m.rating || 0) >= 4).map(m => m.title),
  ]
  const funMin = d.titles.reduce((a, t) => a + t.log.filter(l => inW(l.at)).reduce((x, l) => x + (l.minutes || 0), 0), 0)
  const workouts = d.workouts.filter(w => inWD(w.date))
  const ideas = d.notes.filter(n => n.kind === 'idea' && inW(n.createdAt)).length + J.reduce((a, j) => a + (j.ideas || '').split('\n').filter(x => x.trim()).length, 0) + d.titles.reduce((a, t) => a + t.ideas.filter(i => inW(i.at)).length, 0)
  const plan = d.plans.find(p => p.scope === 'week' && p.key === key)
  const unfinished = plan?.goals.filter(g => !g.done) || []
  const timeByCat = new Map<string, number>()
  for (const t of done) timeByCat.set(t.category, (timeByCat.get(t.category) || 0) + 1)
  const sleep = J.map(j => j.sleepHours).filter((x): x is number => x != null)
  const breakMs = sess.reduce((a, s) => a + s.breakMs, 0)
  return { key, mon, from, to, totalMs, breakMs, byProject, done, charsDone, postponed, J, avgMood, bestDay, worstDay, problems, joys, funMin, workouts, ideas, plan, unfinished, timeByCat, sleepAvg: sleep.length ? sleep.reduce((a, b) => a + b, 0) / sleep.length : undefined, activeDays: new Set([...sess.map(s => dayKey(s.start)), ...J.map(j => j.date)]).size }
}
export type WeekReview = ReturnType<typeof weekReview>

export function reviewText(r: WeekReview) {
  const L = [`# Неделя ${r.key}`, `Работа: ${fmtHours(r.totalMs)}, перерывы ${fmtHours(r.breakMs)}, активных дней ${r.activeDays}/7, закрыто задач ${r.done.length}, тренировок ${r.workouts.length}, досуг ${Math.round(r.funMin / 60)} ч, идей ${r.ideas}. Настроение в среднем ${r.avgMood ?? '—'}${r.sleepAvg ? `, сон ${r.sleepAvg.toFixed(1)} ч` : ''}.`]
  if (r.byProject.length) L.push('## Время по проектам', ...r.byProject.map(x => `- ${x.p.name}: ${fmtHours(x.ms)}, задач ${x.done}`))
  if (r.done.length) L.push('## Продвинулось', ...r.done.slice(0, 20).map(t => `- ${t.title}`), ...r.charsDone.slice(0, 10).map(x => `- ${x}`))
  if (r.postponed.length) L.push('## Откладывается', ...r.postponed.map(x => `- ${x.t.title} (${x.why.join(', ')})`))
  if (r.joys.length) L.push('## Принесло удовольствие', ...r.joys.slice(0, 10).map(x => `- ${x}`))
  if (r.problems.length) L.push('## Мешало', ...r.problems.slice(0, 10).map(x => `- ${x.date}: ${x.text}`))
  if (r.unfinished.length) L.push('## Цели недели не выполнены', ...r.unfinished.map(g => `- ${g.text}`))
  if (r.plan?.result) L.push('## Мой итог', r.plan.result)
  return L.join('\n')
}
