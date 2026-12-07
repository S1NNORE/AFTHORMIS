import { useStore, pickData } from './store'
import type { AppData, Entity, Project, TaskCategory, Priority, TaskStatus, PlanScope } from './types'
import { TASK_CATEGORIES } from './types'
import { guessProject, guessEntity, guessCategory, guessPriority, guessDue, cleanTitle, dayKey, uid, fmtHours } from './util'
import { upcoming } from './schedule'
import { BASE_EXERCISES } from './fitness-data'
import type { FitnessSettings } from './types'
export const defaultFitness = (): FitnessSettings => ({ inventory: ['none', 'mat'], defaultPlace: 'home', weeklyMinutes: 180, workoutsPerWeek: 3, waterGoal: 2000, trackMacros: true })
import type { EventCategory } from './types'
import { remainingReport, weeklyReport, projectMs, projectProgress, hotTasks, entityProgress } from './derived'

/* =====================================================================
   1. Локальный помощник — понимает фразы на русском без интернета.
   2. Мост с Claude — JSON-операции, которые Claude Code пишет в папку
      inbox/ (десктоп) или которые вставляются во вкладку «Claude».
   ===================================================================== */

const SYN: [RegExp, RegExp][] = [
  [/модел/i, /модел/i],
  [/способн|при[её]м|абилк|скилл/i, /при[её]м|способн/i],
  [/анимац/i, /анимац/i],
  [/форм|трансформ|эволюц/i, /форм/i],
  [/vfx|эффект/i, /vfx/i],
  [/sfx|звук|озвуч/i, /sfx|озвуч/i],
  [/баланс/i, /баланс/i],
  [/тест/i, /тест/i],
  [/текстур/i, /текстур/i],
]

function matchItems(e: Entity, phrase: string) {
  const parts = phrase.split(/,|\sи\s|\+|;/).map(s => s.trim()).filter(Boolean)
  const hits = new Set<string>()
  const unknown: string[] = []
  for (const part of parts) {
    let found = false
    for (const [inRe, itemRe] of SYN) {
      if (inRe.test(part)) {
        for (const c of e.checklist) if (itemRe.test(c.text)) { hits.add(c.id); found = true }
      }
    }
    if (!found) {
      const c = e.checklist.find(c => c.text.toLowerCase().includes(part.toLowerCase().slice(0, 5)))
      if (c) hits.add(c.id)
      else unknown.push(part.replace(/^(сделать|сделал|ещё|еще)\s+/i, ''))
    }
  }
  return { ids: [...hits], unknown }
}

export interface AssistantReply { text: string; actions?: string[] }

export function runAssistant(input: string): AssistantReply {
  const st = useStore.getState()
  const d = pickData(st)
  const text = input.trim()
  const low = text.toLowerCase()
  const activeP = d.projects.find(p => p.id === d.settings.activeProjectId) || d.projects[0]
  const proj = guessProject(text, d.projects, d.entities) || activeP

  // --- отчёты
  if (/(что|сколько) осталось|до (бет|релиз|закрыт|теста)|что ещё нужно|что еще нужно/.test(low)) {
    const m = low.match(/до (?:первого )?(?:закрытого )?([а-яa-z]+)/)
    const key = m ? (/бет|тест/.test(m[1]) ? 'бета' : m[1]) : undefined
    return { text: remainingReport(d, proj, key) }
  }
  if (/отч[её]т|за неделю|что я сделал/.test(low)) return { text: weeklyReport(d) }
  if (/гор(ит|ящ)|дедлайн|просроч/.test(low)) {
    const hot = hotTasks(d, 15)
    return { text: hot.length ? '# Горящие задачи\n' + hot.map(({ t, h }) => `- ${h === 'overdue' ? '💀' : '🔥'} ${t.title}${t.due ? ` — до ${t.due}` : ''}`).join('\n') : 'Ничего не горит. Можно спокойно работать по плану.' }
  }
  if (/сколько (часов|времени)|стат/.test(low)) {
    return { text: '# Часы по проектам\n' + d.projects.map(p => `- **${p.name}** — ${fmtHours(projectMs(d, p.id))} (неделя: ${fmtHours(projectMs(d, p.id, 7))}), прогресс ${projectProgress(d, p)}%`).join('\n') }
  }
  if (/^(начни|старт|запусти).*(фокус|сесси)|^фокус/.test(low)) {
    st.startFocus(proj.id)
    st.go('focus')
    return { text: `Сессия по **${proj.name}** запущена. Удачи!` }
  }

  // --- «Добавил Кайто. Модель, способности готовы. Осталось VFX, SFX и баланс»
  const ent = guessEntity(text, d.entities)
  const addM = text.match(/^(добавил|добавила|сделал персонажа|новый персонаж|новый герой)\s+([^.,!]+)/i)
  const doneM = text.match(/([^.!]*?)\s+(готов[аоы]?|сделан[аоы]?|закончен[аоы]?|завершен[аоы]?)\b/i)
  const leftM = text.match(/осталось(?:\s+сделать)?\s+([^.!]+)/i)
  if ((ent || addM) && (doneM || leftM || addM)) {
    const actions: string[] = []
    let e = ent
    if (!e && addM) {
      e = st.addEntity({
        projectId: proj.id, name: addM[2].trim(), kind: 'character',
        checklist: ['Модель', 'Приёмы в конфиге', 'Анимации', 'Формы', 'VFX', 'SFX / озвучка', 'Баланс', 'Тест в команде'].map(t => ({ id: uid(), text: t, done: false })),
      })
      actions.push(`Создан персонаж ${e.name} в ${proj.short}`)
    }
    if (!e) return { text: 'Не понял, о каком персонаже речь.' }
    if (doneM) {
      const phrase = doneM[1].replace(new RegExp(e.name, 'i'), '').replace(/^.*?(добавил[а]?|у него|у неё)\s*/i, '')
      const { ids } = matchItems(e, phrase)
      for (const id of ids) st.toggleEntityItem(e.id, id, true)
      if (ids.length) actions.push(`Отмечено готовым: ${e.checklist.filter(c => ids.includes(c.id)).map(c => c.text).join(', ')}`)
    }
    if (leftM) {
      const { ids, unknown } = matchItems(e, leftM[1])
      const cur = useStore.getState().entities.find(x => x.id === e!.id)!
      for (const id of ids) {
        const item = cur.checklist.find(c => c.id === id)!
        const exists = useStore.getState().tasks.some(t => t.entityId === e!.id && t.status !== 'done' && t.title.toLowerCase().includes(item.text.toLowerCase().slice(0, 5)))
        if (!exists) st.addTask({ projectId: e.projectId, entityId: e.id, title: `${e.name}: ${item.text}`, category: guessCategory(item.text) || 'Characters' })
      }
      for (const u of unknown) {
        st.mut(dd => { dd.entities = dd.entities.map(x => (x.id === e!.id ? { ...x, checklist: [...x.checklist, { id: uid(), text: cleanTitle(u), done: false }] } : x)) })
        st.addTask({ projectId: e.projectId, entityId: e.id, title: `${e.name}: ${cleanTitle(u)}`, category: guessCategory(u) || 'Characters' })
      }
      actions.push(`Задачи на оставшееся: ${[...ids.map(id => cur.checklist.find(c => c.id === id)!.text), ...unknown].join(', ')}`)
    }
    const today = dayKey()
    const j = useStore.getState().journal.find(x => x.date === today)
    st.upsertJournal({
      ...(j || {}), date: today,
      done: ((j?.done || '') + `\n${text}`).trim(),
      linkedEntityIds: [...new Set([...(j?.linkedEntityIds || []), e.id])],
      linkedProjectIds: [...new Set([...(j?.linkedProjectIds || []), e.projectId])],
    })
    actions.push('Запись добавлена в журнал за сегодня')
    const fresh = useStore.getState().entities.find(x => x.id === e!.id)!
    return { text: `**${fresh.name}** — теперь ${entityProgress(fresh)}%.`, actions }
  }

  // --- закрыть задачу: «закрыл/сделал задачу X»
  const closeM = low.match(/^(закрыл|сделал|готово|выполнил|done)[:\s]+(.+)/)
  if (closeM) {
    const q = closeM[2]
    const t = d.tasks.filter(t => t.status !== 'done').find(t => t.title.toLowerCase().includes(q.slice(0, Math.max(6, q.length - 2))))
    if (t) { st.setStatus(t.id, 'done'); return { text: `Закрыл задачу «${t.title}». Так держать!` } }
  }

  // --- по умолчанию: создать задачу
  const cat = guessCategory(text) || 'Gameplay'
  const t = st.addTask({
    projectId: proj.id, title: cleanTitle(text.replace(/^(добавь|создай)\s+(задачу\s+)?/i, '')), category: cat,
    priority: guessPriority(text), due: guessDue(text), entityId: guessEntity(text, d.entities, proj.id)?.id,
  })
  return { text: `Создал задачу в **${proj.short}** · ${cat}${t.due ? ` · до ${t.due}` : ''}: «${t.title}»` }
}

/* ===================== Операции для Claude ===================== */
export type Op =
  | { op: 'addTask'; project?: string; title: string; category?: TaskCategory; priority?: Priority; status?: TaskStatus; due?: string; entity?: string; description?: string; milestone?: string }
  | { op: 'updateTask'; match: string; title?: string; status?: TaskStatus; priority?: Priority; due?: string | null; description?: string; category?: TaskCategory }
  | { op: 'addEntity'; project?: string; name: string; kind?: Entity['kind']; group?: string; note?: string; checklist?: string[] }
  | { op: 'checkEntity'; entity: string; items: string[]; done?: boolean }
  | { op: 'updateEntity'; entity: string; name?: string; group?: string; note?: string; kind?: Entity['kind']; checklist?: (string | { text: string; done?: boolean })[] }
  | { op: 'addMedia'; file: string; caption?: string; tags?: string[]; project?: string; entity?: string; task?: string; issue?: string; date?: string }
  | { op: 'addJournal'; date?: string; done?: string; problems?: string; decisions?: string; next?: string; ideas?: string; mood?: number; wordOfDay?: string; eventOfDay?: string }
  | { op: 'addNote'; text: string }
  | { op: 'logSession'; project: string; minutes: number; date?: string; note?: string }
  | { op: 'addResult'; title: string; skill?: string; project?: string; value?: number; unit?: string; note?: string; date?: string }
  | { op: 'setObjective'; project: string; objective: string; note?: string }
  | { op: 'addMilestone'; project: string; title: string }
  | { op: 'addPlanGoal'; scope: PlanScope; key: string; text: string; project?: string }
  | { op: 'addEvent'; title: string; date: string; time?: string; end?: string; category?: EventCategory; repeat?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'; weekdays?: number[]; until?: string; remindMin?: number; description?: string; location?: string }
  | { op: 'skipEvent'; match: string; date: string }
  | { op: 'addSpecialDay'; from: string; to?: string; title: string; kind?: 'holiday' | 'weekend' | 'vacation' | 'sick' | 'custom'; skip?: EventCategory[] }
  | { op: 'addMemory'; title: string; date?: string; summary?: string; thoughts?: string; rating?: number }
  | { op: 'addTitle'; name: string; kind: 'game' | 'anime' | 'series' | 'film' | 'manga' | 'book' | 'other'; status?: 'planned' | 'active' | 'paused' | 'completed' | 'dropped'; rating?: number; review?: string; year?: string }
  | { op: 'updateTitle'; match: string; status?: 'planned' | 'active' | 'paused' | 'completed' | 'dropped'; rating?: number; review?: string; progress?: Record<string, string>; addMinutes?: number; vibe?: 'cinema' | 'peak' | 'great' | 'good' | 'patience' | 'trash'; idea?: string }
  | { op: 'addProgram'; name: string; goal?: string; place?: 'gym' | 'home' | 'outside'; daysPerWeek?: number; days: { title: string; exercises: { exId?: string; name: string; sets: number; reps: string; rest?: string; note?: string }[] }[]; note?: string }
  | { op: 'logMeal'; name: string; amount?: number; per?: 'g' | 'ml' | 'pcs'; kcal: number; p?: number; f?: number; c?: number; meal?: 'breakfast' | 'lunch' | 'dinner' | 'snack'; date?: string }
  | { op: 'logWorkout'; type?: string; place?: 'gym' | 'home' | 'outside'; minutes?: number; date?: string; exercises: { name: string; exId?: string; sets: { reps?: number; weight?: number; sec?: number; km?: number }[] }[]; note?: string }
  | { op: 'addIssue'; title: string; kind?: 'bug' | 'improvement' | 'idea'; severity?: 'low' | 'mid' | 'high' | 'blocker'; project?: string; steps?: string }
  | { op: 'addRef'; title: string; url?: string; kind?: 'video' | 'article' | 'image' | 'tutorial' | 'audio' | 'other'; tags?: string[]; takeaways?: string; note?: string }
  | { op: 'addLearning'; skill: string; title: string; type?: 'course' | 'book' | 'video' | 'practice' | 'project' | 'other'; url?: string }
  | { op: 'setFitnessGoals'; kcalGoal?: number; proteinGoal?: number; fatGoal?: number; carbGoal?: number; waterGoal?: number; workoutsPerWeek?: number; weeklyMinutes?: number }
  | { op: 'addProject'; name: string; short?: string; kind?: Project['kind']; color?: string; description?: string; keywords?: string[] }

const findProject = (d: AppData, q?: string) => {
  if (!q) return d.projects.find(p => p.id === d.settings.activeProjectId) || d.projects[0]
  const l = q.toLowerCase()
  return d.projects.find(p => p.id === q || p.short.toLowerCase() === l || p.name.toLowerCase() === l)
    || d.projects.find(p => p.name.toLowerCase().includes(l)) || guessProject(q, d.projects, d.entities)
}
const findEntity = (d: AppData, q: string) => d.entities.find(e => e.id === q || e.name.toLowerCase() === q.toLowerCase()) || guessEntity(q, d.entities)

export function applyOps(ops: Op[]): { ok: number; log: string[] } {
  const st = useStore.getState()
  const log: string[] = []
  let ok = 0
  for (const o of ops) {
    const d = pickData(useStore.getState())
    try {
      switch (o.op) {
        case 'addTask': {
          const p = findProject(d, o.project); if (!p) throw new Error('нет проекта ' + o.project)
          const e = o.entity ? findEntity(d, o.entity) : undefined
          const m = o.milestone ? p.milestones.find(x => x.title.toLowerCase().includes(o.milestone!.toLowerCase())) : undefined
          st.addTask({
            projectId: p.id, title: o.title, description: o.description || '',
            category: o.category && (TASK_CATEGORIES as readonly string[]).includes(o.category) ? o.category : guessCategory(o.title) || 'Gameplay',
            priority: o.priority || 'mid', status: o.status || 'todo', due: o.due, entityId: e?.id, milestoneId: m?.id,
            history: [{ at: Date.now(), text: 'Создано Claude' }],
          })
          log.push(`+ задача «${o.title}» → ${p.short}`); break
        }
        case 'updateTask': {
          const q = o.match.toLowerCase()
          const t = d.tasks.find(t => t.id === o.match) || d.tasks.find(t => t.title.toLowerCase().includes(q))
          if (!t) throw new Error('не найдена задача ' + o.match)
          const { op: _o, match: _m, due, ...rest } = o
          st.updateTask(t.id, { ...rest, ...(due !== undefined ? { due: due || undefined } : {}) }, 'Изменено Claude')
          if (o.status === 'done') st.log(`Готово: ${t.title}`, t.projectId, 'CheckCircle2')
          log.push(`~ задача «${t.title}»`); break
        }
        case 'addEntity': {
          const p = findProject(d, o.project); if (!p) throw new Error('нет проекта')
          st.addEntity({ projectId: p.id, name: o.name, kind: o.kind || 'character', group: o.group, note: o.note, checklist: (o.checklist || ['Модель', 'Приёмы в конфиге', 'Анимации', 'VFX', 'SFX / озвучка', 'Баланс']).map(t => ({ id: uid(), text: t, done: false })) })
          log.push(`+ ${o.name}`); break
        }
        case 'checkEntity': {
          const e = findEntity(d, o.entity); if (!e) throw new Error('нет сущности ' + o.entity)
          const { ids, unknown } = matchItems(e, o.items.join(', '))
          for (const id of ids) st.toggleEntityItem(e.id, id, o.done ?? true)
          if (unknown.length) st.mut(dd => { dd.entities = dd.entities.map(x => x.id === e.id ? { ...x, checklist: [...x.checklist, ...unknown.map(u => ({ id: uid(), text: cleanTitle(u), done: o.done ?? true, doneAt: o.done ?? true ? Date.now() : undefined }))] } : x) })
          log.push(`✓ ${e.name}: ${o.items.join(', ')}`); break
        }
        case 'updateEntity': {
          const e = findEntity(d, o.entity); if (!e) throw new Error('нет сущности ' + o.entity)
          const old = new Map(e.checklist.map(c => [c.text.toLowerCase(), c]))
          const checklist = o.checklist?.map(x => {
            const it = typeof x === 'string' ? { text: x } : x
            const prev = old.get(it.text.toLowerCase())
            const done = it.done ?? prev?.done ?? false
            return { id: prev?.id || uid(), text: it.text, done, doneAt: done ? prev?.doneAt || Date.now() : undefined }
          })
          st.updateEntity(e.id, { ...(o.name ? { name: o.name } : {}), ...(o.group !== undefined ? { group: o.group } : {}), ...(o.note !== undefined ? { note: o.note } : {}), ...(o.kind ? { kind: o.kind } : {}), ...(checklist ? { checklist } : {}) })
          log.push(`~ ${o.name || e.name}`); break
        }
        case 'addMedia': throw new Error('картинки принимаются только из папки данных (inbox на ПК)')
        case 'addJournal': {
          const date = o.date || dayKey()
          const j = d.journal.find(x => x.date === date)
          const cat = (a?: string, b?: string) => [a, b].filter(Boolean).join('\n')
          st.upsertJournal({ ...(j || {}), date, done: cat(j?.done, o.done), problems: cat(j?.problems, o.problems), decisions: cat(j?.decisions, o.decisions), next: cat(j?.next, o.next), ideas: cat(j?.ideas, o.ideas), ...(o.mood != null ? { mood: o.mood } : {}), ...(o.wordOfDay ? { wordOfDay: o.wordOfDay } : {}), ...(o.eventOfDay ? { eventOfDay: o.eventOfDay } : {}) })
          log.push(`✎ журнал ${date}`); break
        }
        case 'addNote': st.addNote({ text: o.text, kind: 'note' }); log.push('+ заметка'); break
        case 'logSession': {
          const p = findProject(d, o.project); if (!p) throw new Error('нет проекта')
          const end = o.date ? new Date(o.date + 'T20:00:00').getTime() : Date.now()
          st.addSession({ projectId: p.id, start: end - o.minutes * 6e4, end, activeMs: o.minutes * 6e4, breakMs: 0, note: o.note, manual: true })
          log.push(`⏱ ${o.minutes} мин → ${p.short}`); break
        }
        case 'addResult': {
          const sk = o.skill ? d.skills.find(s => s.name.toLowerCase().includes(o.skill!.toLowerCase())) : undefined
          st.addResult({ title: o.title, skillId: sk?.id, projectId: o.project ? findProject(d, o.project)?.id : undefined, value: o.value, unit: o.unit, note: o.note, date: o.date || dayKey() })
          log.push(`🏆 ${o.title}`); break
        }
        case 'setObjective': {
          const p = findProject(d, o.project); if (!p) throw new Error('нет проекта')
          st.updateProject(p.id, { objective: o.objective, objectiveNote: o.note ?? p.objectiveNote }); log.push(`◎ цель ${p.short}`); break
        }
        case 'addMilestone': {
          const p = findProject(d, o.project); if (!p) throw new Error('нет проекта')
          st.updateProject(p.id, { milestones: [...p.milestones, { id: uid(), title: o.title, order: p.milestones.length }] }); log.push(`⚑ этап ${o.title}`); break
        }
        case 'addPlanGoal': {
          const pid = o.project ? findProject(d, o.project)?.id : undefined
          st.updatePlan(o.scope, o.key, p => { p.goals.push({ id: uid(), text: o.text, done: false, projectId: pid }) }); log.push(`☐ план ${o.key}`); break
        }
        case 'addEvent':
          st.addEvent({ title: o.title, date: o.date, time: o.time, end: o.end, category: o.category || 'event', description: o.description || '', location: o.location, remindMin: o.remindMin ?? 10, recurrence: { freq: o.repeat || 'none', interval: 1, byWeekday: o.weekdays, until: o.until }, skipOnSpecial: o.category === 'class' })
          log.push(`📅 ${o.title}`); break
        case 'skipEvent': {
          const ev = d.events.find(e => e.id === o.match || e.title.toLowerCase().includes(o.match.toLowerCase())); if (!ev) throw new Error('нет события ' + o.match)
          st.setOverride(ev.id, o.date, { skip: true }); log.push(`✗ ${ev.title} ${o.date}`); break
        }
        case 'addSpecialDay': st.addSpecialDay({ from: o.from, to: o.to || o.from, title: o.title, kind: o.kind || 'holiday', skipCategories: o.skip || ['class'] }); log.push(`☀ ${o.title}`); break
        case 'addMemory': st.upsertMemory({ title: o.title, date: o.date || dayKey(), summary: o.summary || '', thoughts: o.thoughts || '', rating: o.rating }); log.push(`✦ ${o.title}`); break
        case 'addTitle': st.addTitle({ name: o.name, kind: o.kind, status: o.status || 'planned', rating: o.rating, review: o.review || '', year: o.year }); log.push(`🎮 ${o.name}`); break
        case 'updateTitle': {
          const t = d.titles.find(x => x.id === o.match || x.name.toLowerCase().includes(o.match.toLowerCase())); if (!t) throw new Error('нет тайтла ' + o.match)
          st.updateTitle(t.id, {
            ...(o.status ? { status: o.status } : {}), ...(o.rating ? { rating: o.rating } : {}), ...(o.review ? { review: o.review } : {}), ...(o.vibe ? { vibe: o.vibe } : {}),
            ...(o.progress ? { progress: { ...t.progress, ...o.progress } } : {}), ...(o.addMinutes ? { minutesSpent: t.minutesSpent + o.addMinutes } : {}),
            ...(o.idea ? { ideas: [{ id: uid(), at: Date.now(), text: o.idea }, ...t.ideas] } : {}),
          })
          log.push(`~ ${t.name}`); break
        }
        case 'addProgram': {
          const ex = [...BASE_EXERCISES, ...d.exercises]
          const pid = uid()
          st.put('programs', { id: pid, name: o.name, goal: o.goal || '', place: o.place || 'gym', daysPerWeek: o.daysPerWeek || o.days.length, note: o.note || '', active: false, byAi: true, createdAt: Date.now(),
            days: o.days.map(dd => ({ id: uid(), title: dd.title, exercises: dd.exercises.map(e => { const m = ex.find(x => x.id === e.exId) || ex.find(x => x.name.toLowerCase() === e.name.toLowerCase()); return { exId: m?.id || e.exId || 'custom', name: m?.name || e.name, sets: e.sets, reps: e.reps, rest: e.rest, note: e.note } }) })) })
          log.push(`🏋 программа «${o.name}»`); break
        }
        case 'logMeal': st.put('meals', { id: uid(), date: o.date || dayKey(), at: Date.now(), meal: o.meal || 'snack', name: o.name, amount: o.amount || 1, per: o.per || 'g', kcal: o.kcal, p: o.p || 0, f: o.f || 0, c: o.c || 0 }); log.push(`🍽 ${o.name}`); break
        case 'logWorkout': {
          const ex = [...BASE_EXERCISES, ...d.exercises]
          st.put('workouts', { id: uid(), date: o.date || dayKey(), minutes: o.minutes || 45, place: o.place || 'gym', type: o.type || 'Силовая', note: o.note || '', createdAt: Date.now(),
            exercises: o.exercises.map(e => { const m = ex.find(x => x.id === e.exId) || ex.find(x => x.name.toLowerCase() === e.name.toLowerCase()); return { exId: m?.id || 'custom', name: m?.name || e.name, sets: e.sets.map(z => ({ ...z, done: true })) } }) })
          log.push(`💪 тренировка`); break
        }
        case 'addIssue': {
          const pr = o.project ? d.projects.find(p => (p.name + ' ' + p.short).toLowerCase().includes(o.project!.toLowerCase())) : undefined
          st.put('issues', { id: uid(), title: o.title, kind: o.kind || 'bug', severity: o.severity || 'mid', status: 'open', area: pr?.id || 'app', steps: o.steps || '', mediaIds: [], createdAt: Date.now() }); log.push(`🐞 ${o.title}`); break
        }
        case 'addRef': st.put('refs', { id: uid(), title: o.title, url: o.url, kind: o.kind || 'video', tags: o.tags || [], status: 'todo', note: o.note || '', takeaways: o.takeaways || '', createdAt: Date.now() }); log.push(`📌 ${o.title}`); break
        case 'addLearning': {
          const sk = d.skills.find(x => x.name.toLowerCase().includes(o.skill.toLowerCase())); if (!sk) throw new Error('нет навыка ' + o.skill)
          st.put('learning', { id: uid(), skillId: sk.id, title: o.title, type: o.type || 'course', url: o.url, progress: 0, done: false, createdAt: Date.now() }); log.push(`📚 ${o.title}`); break
        }
        case 'setFitnessGoals': { const { op: _, ...g } = o; st.setSettings({ fitness: { ...defaultFitness(), ...d.settings.fitness, ...g } }); log.push('🎯 цели обновлены'); break }
        case 'addProject': st.addProject({ name: o.name, short: o.short, kind: o.kind, color: o.color, description: o.description, keywords: o.keywords || [] }); log.push(`+ проект ${o.name}`); break
        default: throw new Error('неизвестная операция')
      }
      ok++
    } catch (e: any) { log.push(`✗ ${(o as any).op}: ${e.message}`) }
  }
  return { ok, log }
}

export function parseOps(raw: string): Op[] {
  const m = raw.match(/```(?:json)?\s*([\s\S]*?)```/)
  const j = JSON.parse(m ? m[1] : raw)
  return Array.isArray(j) ? j : j.ops
}

/* ============== Контекст для Claude (Markdown-снимок) ============== */
export function buildContext(d: AppData) {
  const L: string[] = []
  L.push(`# AFTHORMIS — снимок дел (${new Date().toLocaleString('ru-RU')})`)
  L.push(`\nЭто живой снимок из приложения AFTHORMIS Developer Hub. Чтобы что-то изменить, создай файл \`inbox/<любое-имя>.json\` в этой папке в формате из CLAUDE.md — приложение применит его в течение нескольких секунд. Не редактируй afthormis.json напрямую.`)
  for (const p of d.projects) {
    L.push(`\n## ${p.name} [${p.short}] — ${projectProgress(d, p)}% · ${fmtHours(projectMs(d, p.id))} всего`)
    if (p.description) L.push(p.description)
    if (p.objective) L.push(`**Текущая цель:** ${p.objective}${p.objectiveNote ? ` — ${p.objectiveNote}` : ''}`)
    if (p.milestones.length) L.push('Этапы: ' + p.milestones.map(m => m.title).join(' → '))
    const ents = d.entities.filter(e => e.projectId === p.id)
    if (ents.length) {
      L.push('\n### Персонажи и системы')
      for (const e of ents) L.push(`- ${e.name} (${entityProgress(e)}%): ` + e.checklist.map(c => `${c.done ? '✓' : '·'} ${c.text}`).join('; '))
    }
    const open = d.tasks.filter(t => t.projectId === p.id && t.status !== 'done')
    if (open.length) {
      L.push('\n### Открытые задачи')
      for (const t of open) L.push(`- [${t.status}] ${t.title} · ${t.category} · ${t.priority}${t.due ? ` · до ${t.due}` : ''}`)
    }
  }
  const recent = d.journal.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  if (recent.length) {
    L.push('\n## Последние записи журнала')
    for (const j of recent) L.push(`- ${j.date} (самоощущение ${j.mood}): ${[j.done, j.problems && 'Проблемы: ' + j.problems, j.next && 'Дальше: ' + j.next].filter(Boolean).join(' | ').replace(/\n/g, ' ')}`)
  }
  const up = upcoming(d, 7)
  if (up.length) { L.push('\n## Расписание на 7 дней'); for (const o of up) L.push(`- ${o.date} ${o.time || 'весь день'}${o.end ? '–' + o.end : ''} · ${o.title} (${o.ev.category})`) }
  const fun = d.titles.filter(t => t.status === 'active')
  if (fun.length) { L.push('\n## Досуг — сейчас'); for (const t of fun) L.push(`- ${t.name} (${t.kind}) · ${Object.values(t.progress).filter(Boolean).join(', ')}${t.rating ? ` · ${t.rating}/10` : ''}`) }
  const inbox = d.notes.filter(n => !n.processed)
  if (inbox.length) { L.push('\n## Неразобранные заметки'); for (const n of inbox) L.push(`- ${n.text}`) }
  return L.join('\n')
}

export const CLAUDE_MD = `# AFTHORMIS — инструкция для Claude

Эта папка — данные приложения AFTHORMIS Developer Hub (личный хаб разработки игр и жизни).

- \`AFTHORMIS_CONTEXT.md\` — читаемый снимок всех проектов, задач, персонажей и журнала. Читай его первым.
- \`afthormis.json\` — полные данные. Только чтение.
- \`inbox/\` — сюда кладёшь изменения. Один JSON-файл = пачка операций. Приложение применит их и перенесёт файл в \`inbox/processed/\`.
- \`export/\` — Markdown-выгрузка для Obsidian.

## Формат файла в inbox

\`\`\`json
{ "ops": [
  { "op": "addTask", "project": "GAME", "title": "Кайто: VFX Удар клинком", "category": "Visual Effects", "priority": "high", "due": "2026-12-20", "entity": "Кайто", "milestone": "Визуал" },
  { "op": "updateTask", "match": "часть названия или id", "status": "done" },
  { "op": "checkEntity", "entity": "Кайто", "items": ["Модель", "Приёмы", "Анимации"], "done": true },
  { "op": "addEntity", "project": "GAME", "name": "Рин", "kind": "character", "group": "Герои" },
  { "op": "addJournal", "done": "Что сделано", "problems": "...", "decisions": "...", "next": "...", "ideas": "..." },
  { "op": "logSession", "project": "GAME", "minutes": 90, "note": "хитбоксы" },
  { "op": "addResult", "title": "Первые 100 игроков", "skill": "Геймдизайн", "value": 100, "unit": "игроков" },
  { "op": "setObjective", "project": "GAME", "objective": "...", "note": "..." },
  { "op": "addMilestone", "project": "GAME", "title": "Открытая бета" },
  { "op": "addPlanGoal", "scope": "month", "key": "2026-12", "text": "...", "project": "GAME" },
  { "op": "addNote", "text": "..." },
  { "op": "addEvent", "title": "Матанализ", "date": "2026-12-07", "time": "09:00", "end": "10:20", "category": "class", "repeat": "weekly", "weekdays": [1, 3], "until": "2027-05-30", "remindMin": 15, "location": "ауд. 305" },
  { "op": "skipEvent", "match": "Матанализ", "date": "2026-12-16" },
  { "op": "addSpecialDay", "from": "2026-12-16", "to": "2026-12-17", "title": "День Независимости", "kind": "holiday", "skip": ["class"] },
  { "op": "addMemory", "title": "Первый плейтест с друзьями", "summary": "...", "thoughts": "...", "rating": 5 },
  { "op": "addTitle", "name": "Frieren", "kind": "anime", "status": "active" },
  { "op": "updateTitle", "match": "Frieren", "progress": { "season": "1", "episode": "19" }, "vibe": "cinema", "addMinutes": 24, "idea": "Подача флешбеков через предметы" },
  { "op": "addProject", "name": "...", "short": "ABC", "kind": "game" },
  { "op": "updateEntity", "entity": "Кайто", "group": "Герои", "note": "...", "checklist": ["Модель", { "text": "Приёмы", "done": true }] },
  { "op": "addIssue", "title": "...", "kind": "bug", "severity": "mid", "project": "app", "steps": "что не так / что улучшить" },
  { "op": "addMedia", "file": "media/2026-12-07_kaito-slash.png", "caption": "Кайто: удар клинком", "tags": ["VFX"], "project": "GAME", "entity": "Кайто", "task": "VFX Удар клинком" }
]}
\`\`\`

Категории: ${TASK_CATEGORIES.join(', ')}.
Статусы: backlog, todo, doing, review, done. Приоритеты: low, mid, high, critical.
Категории событий: class, work, reminder, sport, life, event, other. Дни недели: 0=Вс … 6=Сб.
Ключи планов: год \`2026\`, месяц \`2026-12\`, неделя \`2026-W49\`, день \`2026-12-06\`.

## Скриншоты и видео
Положи файл (png, jpg, webp, gif, mp4, webm) в папку данных — обычно в \`media/\` — и добавь в inbox операцию \`addMedia\` с путём относительно папки данных. Приложение загрузит его в галерею, привяжет к проекту / персонажу / задаче / доработке и уберёт исходник в \`media/imported/\`.

## Доработки
\`addIssue\` — баг, улучшение или идея в разделе «Доработки». \`project\`: \`app\` — сама программа, иначе короткое имя проекта. kind: bug, improvement, idea. severity: low, mid, high, blocker.

## Типичные запросы
- «Добавил Кайто, модель и способности готовы, осталось VFX» → checkEntity + addTask на оставшееся + addJournal.
- «Что осталось до беты?» → прочитай AFTHORMIS_CONTEXT.md и ответь списком, ничего не меняя.
`
