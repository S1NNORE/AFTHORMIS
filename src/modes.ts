import type { Settings, WorkMode, Task, Project } from './types'

/* Режимы работы — переключение контекста, а не ограничения.
   Режим подсказывает, что сейчас в приоритете: какие проекты и разделы задач выводить первыми,
   насколько громко напоминать о горящем. Всё остальное остаётся доступным. */
export const DEFAULT_MODES: WorkMode[] = [
  { id: 'dev', name: 'Разработка', icon: 'Hammer', color: '#D4AF37', projectIds: [], categories: ['Gameplay', 'Characters', 'Balance', 'Testing', 'UI/UX'], quiet: false,
    tip: 'Главный проект в приоритете. Одна задача за раз — закрой её до конца.' },
  { id: 'creator', name: 'Творчество', icon: 'Palette', color: '#FF6FB5', projectIds: [], categories: ['Animation', '3D Modeling', 'Visual Effects', 'Sound Design', 'Marketing'], quiet: false,
    tip: 'Рисование, музыка, видео. Не оцениваем — делаем и сохраняем в галерею.' },
  { id: 'personal', name: 'Личное', icon: 'Heart', color: '#5FD3A3', projectIds: [], categories: ['Life', 'Study'], quiet: false,
    tip: 'Учёба, дела, люди, досуг. Работа подождёт.' },
  { id: 'recovery', name: 'Восстановление', icon: 'BedDouble', color: '#9B7BFF', projectIds: [], categories: ['Life'], quiet: true,
    tip: 'Сроки не горят, уведомления о задачах приглушены. Сон, еда, прогулка — это тоже прогресс.' },
]

export const getModes = (s: Settings) => s.modes?.length ? s.modes : DEFAULT_MODES
export const activeMode = (s: Settings) => s.activeMode ? getModes(s).find(m => m.id === s.activeMode) : undefined
export const isQuiet = (s: Settings) => !!activeMode(s)?.quiet

/** Подходит ли задача под режим (пустые списки = «любые») */
export const fitsMode = (m: WorkMode | undefined, t: Task) => !m || ((!m.projectIds.length || m.projectIds.includes(t.projectId)) && (!m.categories.length || m.categories.includes(t.category)))
/** Главный проект режима */
export const modeProject = (m: WorkMode | undefined, projects: Project[]) => m?.projectIds.map(id => projects.find(p => p.id === id)).find(Boolean)
