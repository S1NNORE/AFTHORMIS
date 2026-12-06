export type ID = string

export type ProjectKind = 'game' | 'content' | 'study' | 'skill' | 'life'

export const TASK_CATEGORIES = [
  'Gameplay', 'Characters', 'Animation', '3D Modeling', 'UI/UX', 'Sound Design',
  'Visual Effects', 'Balance', 'Marketing', 'Testing', 'Study', 'Life',
] as const
export type TaskCategory = (typeof TASK_CATEGORIES)[number]

export type Priority = 'low' | 'mid' | 'high' | 'critical'
export type TaskStatus = 'backlog' | 'todo' | 'doing' | 'review' | 'done'

export interface HistoryEntry { at: number; text: string }

export interface ChecklistItem { id: ID; text: string; done: boolean; doneAt?: number }

export interface Task {
  id: ID
  projectId: ID
  title: string
  description: string
  category: TaskCategory
  priority: Priority
  status: TaskStatus
  due?: string            // YYYY-MM-DD
  milestoneId?: ID
  entityId?: ID           // персонаж / система, к которой относится
  links: ID[]             // связанные задачи
  mediaIds: ID[]
  checklist: ChecklistItem[]
  history: HistoryEntry[]
  createdAt: number
  doneAt?: number
  estimateH?: number
  cover?: ID              // своя картинка карточки
}

export interface Milestone { id: ID; title: string; order: number; manualProgress?: number }

/** Персонаж, система, локация — всё, у чего есть «история разработки» */
export interface Entity {
  id: ID
  projectId: ID
  kind: 'character' | 'system' | 'location' | 'feature'
  name: string
  group?: string          // вселенная / раздел
  note?: string
  checklist: ChecklistItem[]
  createdAt: number
  starred?: boolean
  cover?: ID              // аватар / иконка
  banner?: ID             // фон страницы
}

export interface Project {
  id: ID
  name: string
  short: string
  kind: ProjectKind
  color: string
  icon: string            // lucide name
  description: string
  objective?: string
  objectiveNote?: string
  status: 'active' | 'paused' | 'done' | 'idea'
  milestones: Milestone[]
  keywords: string[]      // для авто-распределения заметок
  createdAt: number
  pinned?: boolean
  cover?: ID              // mediaId
  banner?: ID
}

export interface MoodPoint { at: number; value: number; note?: string }

export interface JournalEntry {
  id: ID
  date: string            // YYYY-MM-DD
  createdAt: number
  mood: number            // самоощущение 0-100 (общее за день)
  drive: boolean          // желание действовать
  wakeMood?: number       // как проснулся 0-100
  wakeTime?: string       // HH:MM
  sleepHours?: number
  workDesire?: number     // желание работать 0-100
  energy?: number         // энергия 0-100
  moodLog?: MoodPoint[]   // отметки настроения в течение дня
  summary?: string        // итог дня
  gratitude?: string      // за что благодарен / что порадовало
  wordOfDay: string
  eventOfDay: string
  done: string
  problems: string
  decisions: string
  next: string
  ideas: string
  linkedTaskIds: ID[]
  linkedEntityIds: ID[]
  linkedProjectIds: ID[]
  mediaIds: ID[]
}

export interface MediaItem {
  id: ID
  name: string
  type: 'image' | 'video'
  mime: string
  projectId?: ID
  entityId?: ID
  taskId?: ID
  tags: string[]
  caption: string
  createdAt: number
  takenAt: string         // YYYY-MM-DD — дата «как выглядело тогда»
  favorite?: boolean
  size: number
  hidden?: boolean        // служебная картинка (обложка, фон) — не показывать в галерее
}

export interface Session {
  id: ID
  projectId: ID
  taskId?: ID
  start: number
  end: number
  activeMs: number
  breakMs: number
  note?: string
  manual?: boolean
}

export interface Skill {
  id: ID
  name: string
  group: string
  icon: string
  color: string
  xp: number
  projectIds: ID[]        // часы этих проектов дают опыт
  categories?: TaskCategory[] // закрытые задачи этих категорий дают опыт
  description?: string
}

export interface ResultLog {
  id: ID
  skillId?: ID
  projectId?: ID
  date: string
  title: string
  value?: number
  unit?: string
  note?: string
}

export type PlanScope = 'year' | 'month' | 'week' | 'day'
export interface PlanItem { id: ID; text: string; done: boolean; projectId?: ID }
export interface Plan {
  id: ID
  scope: PlanScope
  key: string             // 2026 | 2026-12 | 2026-W49 | 2026-12-06
  goals: PlanItem[]
  result: string
  rating?: number
}

export type NoteKind = 'task' | 'idea' | 'note' | 'journal'
export interface QuickNote {
  id: ID
  text: string
  createdAt: number
  projectId?: ID
  category?: TaskCategory
  kind: NoteKind
  processed: boolean
  convertedTaskId?: ID
}

/* ---------- Расписание ---------- */
export type EventCategory = 'class' | 'work' | 'reminder' | 'life' | 'event' | 'sport' | 'other'
export interface Recurrence {
  freq: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'
  interval: number
  byWeekday?: number[]    // 0=Вс … 6=Сб
  until?: string          // YYYY-MM-DD включительно
  weekParity?: 'odd' | 'even' // числитель/знаменатель для пар
}
export interface EventOverride { skip?: boolean; title?: string; time?: string; end?: string; note?: string; location?: string }
export interface CalEvent {
  id: ID
  title: string
  description: string
  date: string            // первая дата
  time?: string           // HH:MM, нет — весь день
  end?: string            // HH:MM
  category: EventCategory
  color?: string
  location?: string
  projectId?: ID
  recurrence: Recurrence
  remindMin?: number      // за сколько минут напомнить (0 = в момент начала)
  exceptions: Record<string, EventOverride>
  mediaIds: ID[]
  createdAt: number
  skipOnSpecial?: boolean // не проводить в праздники/каникулы
  cover?: ID
}
export interface Occurrence { ev: CalEvent; date: string; time?: string; end?: string; title: string; note?: string; location?: string; moved?: boolean }
export interface EventMemory {
  id: ID
  eventId?: ID
  date: string
  title: string
  summary: string
  thoughts: string
  rating?: number
  mood?: number
  mediaIds: ID[]
  createdAt: number
}
export interface SpecialDay {
  id: ID
  from: string
  to: string
  kind: 'holiday' | 'weekend' | 'vacation' | 'sick' | 'custom'
  title: string
  skipCategories: EventCategory[]
}

/* ---------- Диалоги с собой ---------- */
export interface SelfMessage { id: ID; at: number; side: 'me' | 'self'; text: string; mediaIds?: ID[] }
export interface SelfChat { id: ID; title: string; createdAt: number; updatedAt: number; pinned?: boolean; emoji?: string; messages: SelfMessage[]; selfName?: string }

/* ---------- Досуг: игры, аниме, кино, книги ---------- */
export type TitleKind = 'game' | 'anime' | 'series' | 'film' | 'manga' | 'book' | 'other'
export type TitleStatus = 'planned' | 'active' | 'paused' | 'completed' | 'dropped'
export type Vibe = 'cinema' | 'peak' | 'great' | 'good' | 'patience' | 'trash'
export interface TitleProgress { season?: string; episode?: string; arc?: string; chapter?: string; page?: string; time?: string; mission?: string; percent?: number; note?: string }
export interface TitleLog { id: ID; at: number; text: string; vibe?: Vibe; progress?: string; minutes?: number }
export interface TitleIdea { id: ID; at: number; text: string; sent?: boolean }
export interface Title {
  id: ID
  kind: TitleKind
  name: string
  original?: string
  year?: string
  creator?: string        // студия / автор / разработчик
  platform?: string
  cover?: ID
  banner?: ID
  color?: string          // доминирующий цвет обложки
  status: TitleStatus
  rating?: number         // 1–10
  vibe?: Vibe             // как идёт прямо сейчас / итоговое ощущение
  progress: TitleProgress
  totalEpisodes?: number
  minutesSpent: number
  timesCompleted: number
  review: string
  ideas: TitleIdea[]
  log: TitleLog[]
  tags: string[]
  startedAt?: string
  finishedAt?: string
  createdAt: number
  favorite?: boolean
}

export interface Theme {
  accent: string
  text: string
  bg: string
  panel: string
  bgImage?: ID
  bgDim: number           // 0–100
  bgBlur: number          // px
  radius: number
}

export interface ActivityEvent { id: ID; at: number; text: string; projectId?: ID; icon?: string }

export interface Settings {
  userName: string
  afkMinutes: number
  dailyGoalMinutes: number
  dataFolder?: string     // Tauri: папка для данных и моста с Claude
  autoSlideshow: boolean
  sound: boolean
  reduceMotion: boolean
  accent: string
  activeProjectId?: ID
  onboarded?: boolean
  lock?: { enabled: boolean; salt: string; hash: string; autoLockMin: number }
  sync?: { folder?: string; lastSync?: number; withMedia: boolean; accountId?: string }
  deviceName?: string
  dayStart?: string       // начало сетки расписания HH:MM
  dayEnd?: string
  theme?: Theme
  mode?: 'work' | 'fun'
  autoUpdateCheck?: boolean
}

export interface FocusState {
  running: boolean
  paused: boolean
  projectId?: ID
  taskId?: ID
  start?: number
  activeMs: number
  breakMs: number
  lastTick?: number
  lastActivity?: number
  nextStep?: string
  afkPrompted?: boolean
  idleMs: number          // накопленный простой, который ещё не решили — работа это или перерыв
}

export interface AppData {
  version: number
  projects: Project[]
  tasks: Task[]
  entities: Entity[]
  journal: JournalEntry[]
  media: MediaItem[]
  sessions: Session[]
  skills: Skill[]
  results: ResultLog[]
  plans: Plan[]
  notes: QuickNote[]
  activity: ActivityEvent[]
  achievements: Record<string, number>
  settings: Settings
  events: CalEvent[]
  memories: EventMemory[]
  specialDays: SpecialDay[]
  chats: SelfChat[]
  titles: Title[]
  deleted: Record<string, number>   // «надгробия» для синхронизации устройств
  stamps: Record<string, number>    // когда менялся каждый объект — для слияния устройств
  deviceId?: string
  savedAt?: number
}
