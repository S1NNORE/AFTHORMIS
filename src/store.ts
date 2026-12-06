import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  AppData, Task, Project, Entity, JournalEntry, MediaItem, Session, Skill, ResultLog, Plan, QuickNote,
  FocusState, Settings, ID, TaskStatus, PlanScope, CalEvent, EventMemory, SpecialDay, SelfChat, SelfMessage, EventOverride, Title,
} from './types'
import { makeEmpty, normalize } from './empty'
import { uid, dayKey, statusLabel } from './util'

export interface Toast { id: string; title: string; text?: string; icon?: string; kind?: 'ach' | 'info' | 'warn' }

interface UI {
  route: string
  params: Record<string, string>
  quickOpen: boolean
  paletteOpen: boolean
  toasts: Toast[]
  afkOpen: boolean
  locked: boolean
}

export const COLLECTIONS = ['projects', 'tasks', 'entities', 'journal', 'media', 'sessions', 'skills', 'results', 'plans', 'notes', 'activity', 'events', 'memories', 'specialDays', 'chats', 'titles', 'refs', 'learning', 'practice', 'exercises', 'workouts', 'programs', 'body', 'prs', 'foods', 'meals', 'water', 'aiChats', 'issues', 'conflicts'] as const
type CollKey = (typeof COLLECTIONS)[number]

interface Actions {
  go: (route: string, params?: Record<string, string>) => void
  setUI: (p: Partial<UI>) => void
  toast: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: string) => void

  mut: (fn: (d: AppData) => void) => void
  log: (text: string, projectId?: ID, icon?: string) => void

  addTask: (t: Partial<Task> & Pick<Task, 'title' | 'projectId'>) => Task
  updateTask: (id: ID, patch: Partial<Task>, why?: string) => void
  setStatus: (id: ID, s: TaskStatus) => void
  deleteTask: (id: ID) => void
  linkTasks: (a: ID, b: ID) => void

  addProject: (p: Partial<Project> & Pick<Project, 'name'>) => Project
  updateProject: (id: ID, patch: Partial<Project>) => void
  deleteProject: (id: ID) => void

  addEntity: (e: Partial<Entity> & Pick<Entity, 'name' | 'projectId'>) => Entity
  updateEntity: (id: ID, patch: Partial<Entity>) => void
  toggleEntityItem: (id: ID, itemId: ID, done?: boolean) => void
  deleteEntity: (id: ID) => void

  upsertJournal: (e: Partial<JournalEntry> & { date: string }) => JournalEntry
  deleteJournal: (id: ID) => void

  addMedia: (m: MediaItem) => void
  updateMedia: (id: ID, patch: Partial<MediaItem>) => void
  deleteMedia: (id: ID) => void

  addSession: (s: Omit<Session, 'id'>) => void
  deleteSession: (id: ID) => void

  addSkill: (s: Partial<Skill> & Pick<Skill, 'name'>) => void
  updateSkill: (id: ID, patch: Partial<Skill>) => void
  deleteSkill: (id: ID) => void
  addResult: (r: Omit<ResultLog, 'id'>) => void
  deleteResult: (id: ID) => void

  getPlan: (scope: PlanScope, key: string) => Plan
  updatePlan: (scope: PlanScope, key: string, fn: (p: Plan) => void) => void

  addNote: (n: Omit<QuickNote, 'id' | 'createdAt' | 'processed'>) => QuickNote
  updateNote: (id: ID, patch: Partial<QuickNote>) => void
  deleteNote: (id: ID) => void

  setFocus: (p: Partial<FocusState>) => void
  startFocus: (projectId: ID, taskId?: ID, nextStep?: string) => void
  stopFocus: (note?: string) => void

  addEvent: (e: Partial<CalEvent> & Pick<CalEvent, 'title' | 'date'>) => CalEvent
  updateEvent: (id: ID, patch: Partial<CalEvent>) => void
  setOverride: (id: ID, date: string, o: EventOverride | null) => void
  deleteEvent: (id: ID) => void
  upsertMemory: (m: Partial<EventMemory> & Pick<EventMemory, 'date' | 'title'>) => EventMemory
  deleteMemory: (id: ID) => void
  addSpecialDay: (d: Omit<SpecialDay, 'id'>) => void
  deleteSpecialDay: (id: ID) => void
  addChat: (title?: string) => SelfChat
  updateChat: (id: ID, patch: Partial<SelfChat>) => void
  addMessage: (chatId: ID, m: Omit<SelfMessage, 'id' | 'at'>) => void
  deleteMessage: (chatId: ID, msgId: ID) => void
  deleteChat: (id: ID) => void
  logMood: (value: number, note?: string) => void
  put: <K extends CollKey>(k: K, item: AppData[K] extends (infer T)[] ? T : never) => void
  patch: <K extends CollKey>(k: K, id: ID, p: Partial<AppData[K] extends (infer T)[] ? T : never>) => void
  remove: (k: CollKey, id: ID) => void
  addTitle: (t: Partial<Title> & Pick<Title, 'name' | 'kind'>) => Title
  updateTitle: (id: ID, patch: Partial<Title>) => void
  deleteTitle: (id: ID) => void

  setSettings: (p: Partial<Settings>) => void
  replaceData: (d: AppData) => void
  resetData: () => void
}

export type Store = AppData & UI & { focus: FocusState } & Actions

const emptyFocus: FocusState = { running: false, paused: false, activeMs: 0, breakMs: 0, idleMs: 0 }

export const useStore = create<Store>()(persist((set, get) => {
  const mut = (fn: (d: AppData) => void) => set(s => {
    const d = { ...pickData(s as Store) } as AppData
    for (const k of COLLECTIONS) (d as any)[k] = [...(s as any)[k]]
    d.achievements = { ...s.achievements }; d.settings = { ...s.settings }
    d.deleted = { ...s.deleted }; d.stamps = { ...s.stamps }
    fn(d)
    d.activity = d.activity.slice(0, 300)
    // отметки времени изменений — чтобы устройства могли сливать данные без потерь
    const now = Date.now()
    for (const k of COLLECTIONS) {
      const before = (s as any)[k] as { id: ID }[]
      const after = (d as any)[k] as { id: ID }[]
      if (before === after) continue
      const oldRefs = new Set(before)
      const newIds = new Set(after.map(x => x.id))
      for (const x of after) if (!oldRefs.has(x)) d.stamps[x.id] = now
      for (const x of before) if (!newIds.has(x.id)) { d.deleted[x.id] = now; delete d.stamps[x.id] }
    }
    if (d.settings !== s.settings && JSON.stringify(d.settings) !== JSON.stringify(s.settings)) d.stamps.__settings = now
    for (const a in d.achievements) if (!s.achievements[a]) d.stamps['ach:' + a] = now
    d.savedAt = now
    return d
  })
  const replace = <T extends { id: ID }>(arr: T[], id: ID, fn: (x: T) => T) => arr.map(x => (x.id === id ? fn(x) : x))
  const log = (text: string, projectId?: ID, icon?: string) =>
    mut(d => { d.activity.unshift({ id: uid(), at: Date.now(), text, projectId, icon }) })

  return {
    ...makeEmpty(),
    route: 'dashboard', params: {}, quickOpen: false, paletteOpen: false, toasts: [], afkOpen: false, locked: false,
    focus: emptyFocus,

    go: (route, params = {}) => { set({ route, params }); window.scrollTo?.(0, 0); document.querySelector('.main')?.scrollTo?.(0, 0) },
    setUI: p => set(p as any),
    toast: t => {
      const id = uid()
      set(s => ({ toasts: [...s.toasts, { ...t, id }] }))
      setTimeout(() => get().dismiss(id), t.kind === 'ach' ? 6000 : 3800)
    },
    dismiss: id => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
    mut, log,

    addTask: t => {
      const task: Task = {
        id: uid(), description: '', category: 'Gameplay', priority: 'mid', status: 'todo', links: [], mediaIds: [],
        checklist: [], history: [{ at: Date.now(), text: 'Задача создана' }], createdAt: Date.now(), ...t,
      }
      mut(d => { d.tasks.unshift(task) })
      log(`Новая задача: ${task.title}`, task.projectId, 'Plus')
      return task
    },
    updateTask: (id, patch, why) => mut(d => {
      d.tasks = replace(d.tasks, id, x => {
        const n = { ...x, ...patch }
        if (patch.status && patch.status !== x.status) {
          n.history = [...x.history, { at: Date.now(), text: `Статус: ${statusLabel[x.status]} → ${statusLabel[patch.status]}` }]
          n.doneAt = patch.status === 'done' ? Date.now() : undefined
        } else if (why) n.history = [...x.history, { at: Date.now(), text: why }]
        return n
      })
    }),
    setStatus: (id, s) => {
      const t = get().tasks.find(x => x.id === id)
      if (!t || t.status === s) return
      get().updateTask(id, { status: s })
      if (s === 'done') log(`Готово: ${t.title}`, t.projectId, 'CheckCircle2')
    },
    deleteTask: id => mut(d => {
      d.tasks = d.tasks.filter(t => t.id !== id).map(t => ({ ...t, links: t.links.filter(l => l !== id) }))
    }),
    linkTasks: (a, b) => mut(d => {
      if (a === b) return
      d.tasks = d.tasks.map(t =>
        t.id === a && !t.links.includes(b) ? { ...t, links: [...t.links, b] }
          : t.id === b && !t.links.includes(a) ? { ...t, links: [...t.links, a] } : t)
    }),

    addProject: p => {
      const pr: Project = {
        id: uid(), short: p.name.slice(0, 3).toUpperCase(), kind: 'game', color: '#D4AF37', icon: 'Gamepad2', description: '',
        status: 'active', milestones: [], keywords: [], createdAt: Date.now(), ...p,
      }
      mut(d => { d.projects.push(pr) })
      log(`Новый проект: ${pr.name}`, pr.id, 'FolderPlus')
      return pr
    },
    updateProject: (id, patch) => mut(d => { d.projects = replace(d.projects, id, x => ({ ...x, ...patch })) }),
    deleteProject: id => mut(d => {
      d.projects = d.projects.filter(p => p.id !== id)
      d.tasks = d.tasks.filter(t => t.projectId !== id)
      d.entities = d.entities.filter(e => e.projectId !== id)
    }),

    addEntity: e => {
      const en: Entity = { id: uid(), kind: 'character', checklist: [], createdAt: Date.now(), ...e }
      mut(d => { d.entities.push(en) })
      log(`Добавлен: ${en.name}`, en.projectId, 'UserPlus')
      return en
    },
    updateEntity: (id, patch) => mut(d => { d.entities = replace(d.entities, id, x => ({ ...x, ...patch })) }),
    toggleEntityItem: (id, itemId, done) => {
      const e = get().entities.find(x => x.id === id)
      const it = e?.checklist.find(c => c.id === itemId)
      if (!e || !it) return
      const v = done ?? !it.done
      if (v === it.done) return
      mut(d => {
        d.entities = replace(d.entities, id, x => ({
          ...x, checklist: x.checklist.map(c => (c.id === itemId ? { ...c, done: v, doneAt: v ? Date.now() : undefined } : c)),
        }))
      })
      if (v) log(`${e.name}: ${it.text} ✓`, e.projectId, 'Check')
    },
    deleteEntity: id => mut(d => {
      d.entities = d.entities.filter(e => e.id !== id)
      d.tasks = d.tasks.map(t => (t.entityId === id ? { ...t, entityId: undefined } : t))
    }),

    upsertJournal: e => {
      const ex = e.id ? get().journal.find(j => j.id === e.id) : undefined
      const { id: _ignore, ...rest } = e
      const ex2 = ex || get().journal.find(j => j.date === e.date)
      const j: JournalEntry = {
        createdAt: Date.now(), mood: 60, drive: true, wordOfDay: '', eventOfDay: '', done: '', problems: '',
        decisions: '', next: '', ideas: '', linkedTaskIds: [], linkedEntityIds: [], linkedProjectIds: [], mediaIds: [],
        ...ex2, ...rest, id: ex2?.id || uid(),
      }
      mut(d => {
        if (ex2) d.journal = replace(d.journal, j.id, () => j)
        else d.journal.unshift(j)
      })
      if (!ex2) log(`Запись в журнале за ${j.date}`, j.linkedProjectIds[0], 'NotebookPen')
      return j
    },
    deleteJournal: id => mut(d => { d.journal = d.journal.filter(j => j.id !== id) }),

    addMedia: m => { mut(d => { d.media.unshift(m) }); log(`Медиа: ${m.caption || m.name}`, m.projectId, m.type === 'video' ? 'Film' : 'Image') },
    updateMedia: (id, patch) => mut(d => { d.media = replace(d.media, id, x => ({ ...x, ...patch })) }),
    deleteMedia: id => mut(d => { d.media = d.media.filter(m => m.id !== id) }),

    addSession: s => mut(d => { d.sessions.push({ ...s, id: uid() }) }),
    deleteSession: id => mut(d => { d.sessions = d.sessions.filter(s => s.id !== id) }),

    addSkill: s => mut(d => { d.skills.push({ id: uid(), group: 'Другое', icon: 'Star', color: '#D4AF37', xp: 0, projectIds: [], categories: [], ...s }) }),
    updateSkill: (id, patch) => mut(d => { d.skills = replace(d.skills, id, x => ({ ...x, ...patch })) }),
    deleteSkill: id => mut(d => { d.skills = d.skills.filter(s => s.id !== id) }),
    addResult: r => { mut(d => { d.results.unshift({ ...r, id: uid() }) }); log(`Результат: ${r.title}`, r.projectId, 'Trophy') },
    deleteResult: id => mut(d => { d.results = d.results.filter(r => r.id !== id) }),

    getPlan: (scope, key) => get().plans.find(p => p.scope === scope && p.key === key) || { id: '', scope, key, goals: [], result: '' },
    updatePlan: (scope, key, fn) => mut(d => {
      let p = d.plans.find(x => x.scope === scope && x.key === key)
      p = p ? { ...p, goals: [...p.goals] } : { id: uid(), scope, key, goals: [], result: '' }
      fn(p)
      d.plans = [...d.plans.filter(x => !(x.scope === scope && x.key === key)), p]
    }),

    addNote: n => {
      const note: QuickNote = { ...n, id: uid(), createdAt: Date.now(), processed: false }
      mut(d => { d.notes.unshift(note) })
      return note
    },
    updateNote: (id, patch) => mut(d => { d.notes = replace(d.notes, id, x => ({ ...x, ...patch })) }),
    deleteNote: id => mut(d => { d.notes = d.notes.filter(n => n.id !== id) }),

    setFocus: p => set(s => ({ focus: { ...s.focus, ...p } })),
    startFocus: (projectId, taskId, nextStep) => {
      const now = Date.now()
      set({ focus: { running: true, paused: false, projectId, taskId, nextStep, start: now, lastTick: now, lastActivity: now, activeMs: 0, breakMs: 0, idleMs: 0 } })
      get().mut(d => { d.settings.activeProjectId = projectId })
      const p = get().projects.find(x => x.id === projectId)
      log(`Начата сессия: ${p?.short || ''}`, projectId, 'Play')
    },
    stopFocus: note => {
      const f = get().focus
      if (f.running && f.projectId && f.start) {
        const active = f.activeMs + f.idleMs
        if (active > 60_000) {
          get().addSession({ projectId: f.projectId, taskId: f.taskId, start: f.start, end: Date.now(), activeMs: active, breakMs: f.breakMs, note })
          const p = get().projects.find(x => x.id === f.projectId)
          log(`Сессия ${p?.short}: ${Math.round(active / 60000)} мин`, f.projectId, 'Timer')
        }
      }
      set({ focus: emptyFocus, afkOpen: false })
    },

    addEvent: e => {
      const ev: CalEvent = { id: uid(), description: '', category: 'event', recurrence: { freq: 'none', interval: 1 }, exceptions: {}, mediaIds: [], createdAt: Date.now(), ...e }
      mut(d => { d.events.push(ev) })
      log(`Событие: ${ev.title}`, ev.projectId, 'CalendarCheck')
      return ev
    },
    updateEvent: (id, patch) => mut(d => { d.events = replace(d.events, id, x => ({ ...x, ...patch })) }),
    setOverride: (id, date, o) => mut(d => {
      d.events = replace(d.events, id, x => {
        const ex = { ...x.exceptions }
        if (o) ex[date] = { ...ex[date], ...o }; else delete ex[date]
        return { ...x, exceptions: ex }
      })
    }),
    deleteEvent: id => mut(d => { d.events = d.events.filter(e => e.id !== id) }),
    upsertMemory: m => {
      const ex = m.id ? get().memories.find(x => x.id === m.id) : m.eventId ? get().memories.find(x => x.eventId === m.eventId && x.date === m.date) : undefined
      const mem: EventMemory = { summary: '', thoughts: '', mediaIds: [], createdAt: Date.now(), ...ex, ...m, id: ex?.id || m.id || uid() }
      mut(d => { if (ex) d.memories = replace(d.memories, mem.id, () => mem); else d.memories.unshift(mem) })
      if (!ex) log(`Воспоминание: ${mem.title}`, undefined, 'BookMarked')
      return mem
    },
    deleteMemory: id => mut(d => { d.memories = d.memories.filter(m => m.id !== id) }),
    addSpecialDay: x => mut(d => { d.specialDays.push({ ...x, id: uid() }) }),
    deleteSpecialDay: id => mut(d => { d.specialDays = d.specialDays.filter(x => x.id !== id) }),
    addChat: title => {
      const c: SelfChat = { id: uid(), title: title || 'Разговор с собой', createdAt: Date.now(), updatedAt: Date.now(), messages: [], selfName: 'Внутренний голос' }
      mut(d => { d.chats.unshift(c) })
      return c
    },
    updateChat: (id, patch) => mut(d => { d.chats = replace(d.chats, id, x => ({ ...x, ...patch, updatedAt: Date.now() })) }),
    addMessage: (chatId, m) => mut(d => { d.chats = replace(d.chats, chatId, x => ({ ...x, updatedAt: Date.now(), messages: [...x.messages, { ...m, id: uid(), at: Date.now() }] })) }),
    deleteMessage: (chatId, msgId) => mut(d => { d.chats = replace(d.chats, chatId, x => ({ ...x, messages: x.messages.filter(m => m.id !== msgId) })) }),
    deleteChat: id => mut(d => { d.chats = d.chats.filter(c => c.id !== id) }),
    logMood: (value, note) => {
      const k = dayKey()
      const j = get().journal.find(x => x.date === k)
      const log2 = [...(j?.moodLog || []), { at: Date.now(), value, note }]
      const avg = Math.round(log2.reduce((a, p) => a + p.value, 0) / log2.length)
      get().upsertJournal({ ...(j || {}), date: k, moodLog: log2, mood: avg })
    },

    put: (k, item) => mut(d => { (d as any)[k] = [item, ...(d as any)[k].filter((x: any) => x.id !== (item as any).id)] }),
    patch: (k, id, p) => mut(d => { (d as any)[k] = (d as any)[k].map((x: any) => x.id === id ? { ...x, ...p } : x) }),
    remove: (k, id) => mut(d => { (d as any)[k] = (d as any)[k].filter((x: any) => x.id !== id) }),
    addTitle: t => {
      const x: Title = { id: uid(), status: 'planned', progress: {}, minutesSpent: 0, timesCompleted: 0, review: '', ideas: [], log: [], tags: [], createdAt: Date.now(), ...t }
      mut(d => { d.titles.unshift(x) })
      log(`Досуг: ${x.name}`, undefined, 'Gamepad2')
      return x
    },
    updateTitle: (id, patch) => mut(d => { d.titles = replace(d.titles, id, x => ({ ...x, ...patch })) }),
    deleteTitle: id => mut(d => { d.titles = d.titles.filter(t => t.id !== id) }),

    setSettings: p => mut(d => { d.settings = { ...d.settings, ...p } }),
    replaceData: d => set({ ...normalize(d) }),
    resetData: () => set({ ...makeEmpty(), focus: emptyFocus }),
  }
}, {
  name: 'afthormis-data-v1',
  storage: createJSONStorage(() => localStorage),
  partialize: s => ({ ...pickData(s), focus: s.focus }) as any,
  merge: (persisted, current) => ({ ...current, ...normalize((persisted || {}) as any), focus: (persisted as any)?.focus || current.focus, locked: !!(persisted as any)?.settings?.lock?.enabled }),
}))

export function pickData(s: Store): AppData {
  return {
    version: s.version, projects: s.projects, tasks: s.tasks, entities: s.entities, journal: s.journal, media: s.media,
    sessions: s.sessions, skills: s.skills, results: s.results, plans: s.plans, notes: s.notes, activity: s.activity,
    achievements: s.achievements, settings: s.settings, events: s.events, memories: s.memories, specialDays: s.specialDays,
    chats: s.chats, titles: s.titles, refs: s.refs, learning: s.learning, practice: s.practice, exercises: s.exercises, workouts: s.workouts, programs: s.programs, body: s.body, prs: s.prs, foods: s.foods, meals: s.meals, water: s.water, aiChats: s.aiChats, issues: s.issues, conflicts: s.conflicts, deleted: s.deleted, stamps: s.stamps, deviceId: s.deviceId, savedAt: s.savedAt,
  }
}

export const todayKey = () => dayKey()
