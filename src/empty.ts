import type { AppData } from './types'
import { uid } from './util'

/** Пустой профиль. В сборке приложения нет ни одного личного байта — данные живут только на устройстве. */
export function makeEmpty(): AppData {
  return {
    version: 2, projects: [], tasks: [], entities: [], journal: [], media: [], sessions: [], skills: [], results: [],
    plans: [], notes: [], activity: [], achievements: {}, events: [], memories: [], specialDays: [], chats: [], titles: [], refs: [], learning: [], practice: [], exercises: [], workouts: [], programs: [], body: [], prs: [], foods: [], meals: [], water: [], aiChats: [], issues: [], conflicts: [],
    deleted: {}, stamps: {}, deviceId: uid(),
    settings: {
      userName: 'Разработчик', afkMinutes: 25, dailyGoalMinutes: 180, autoSlideshow: true, sound: true, reduceMotion: false,
      accent: '#D4AF37', dayStart: '07:00', dayEnd: '23:00',
    },
  }
}

/** Достраивает недостающие поля у данных из старых бэкапов и других устройств */
export function normalize(d: Partial<AppData>): AppData {
  const e = makeEmpty()
  const out = { ...e, ...d } as AppData
  for (const k of Object.keys(e) as (keyof AppData)[]) if ((out as any)[k] == null) (out as any)[k] = (e as any)[k]
  out.settings = { ...e.settings, ...(d.settings || {}) }
  out.journal = out.journal.map(j => ({ moodLog: [], ...j }))
  out.events = out.events.map(ev => ({ ...ev, exceptions: ev.exceptions || {}, mediaIds: ev.mediaIds || [], description: ev.description || '', recurrence: ev.recurrence || { freq: 'none', interval: 1 } }))
  out.titles = out.titles.map(t => ({ ...t, progress: t.progress || {}, ideas: t.ideas || [], log: t.log || [], tags: t.tags || [], review: t.review || '', minutesSpent: t.minutesSpent || 0, timesCompleted: t.timesCompleted || 0 }))
  out.version = 2
  return out
}
