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
  dayRating?: number      // оценка дня 1–10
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
  tier?: string
}

export interface Theme {
  accent: string
  text: string
  bg: string
  panel: string
  bgImage?: ID
  bgVideo?: ID
  bgDim: number           // 0–100
  bgBlur: number          // px
  radius: number
}

/* ---------- Профиль ---------- */
export interface SocialLink { id: ID; platform: string; url: string; handle?: string; followers?: number; note?: string }
export interface Profile {
  name?: string
  birthDate?: string
  sex?: 'm' | 'f'
  heightCm?: number
  city?: string
  occupation?: string
  bio?: string
  goals?: string
  chronotype?: 'lark' | 'owl' | 'mixed'
  wakeTarget?: string
  sleepTarget?: string
  activityLevel?: 'low' | 'mid' | 'high'
  fitnessGoal?: 'lose' | 'keep' | 'gain' | 'strength' | 'endurance'
  diet?: string
  restrictions?: string
  avatar?: ID
  socials: SocialLink[]
  custom: { id: ID; label: string; value: string }[]
}

/* ---------- Референсы ---------- */
export type RefKind = 'video' | 'article' | 'image' | 'tutorial' | 'audio' | 'other'
export interface RefItem {
  id: ID
  title: string
  url?: string
  mediaId?: ID
  kind: RefKind
  tags: string[]
  projectId?: ID
  skillId?: ID
  status: 'todo' | 'seen' | 'used'
  note: string
  takeaways: string
  rating?: number
  createdAt: number
  pinned?: boolean
}

/* ---------- Навыки: обучение ---------- */
export interface LearnItem { id: ID; skillId: ID; title: string; type: 'course' | 'book' | 'video' | 'practice' | 'project' | 'other'; url?: string; progress: number; done: boolean; note?: string; createdAt: number }
export interface PracticeLog { id: ID; skillId: ID; at: number; minutes: number; note: string; quality?: number }

/* ---------- Физическая активность ---------- */
export type Place = 'gym' | 'home' | 'outside'
export interface Exercise { id: ID; name: string; en?: string; muscles: string[]; equipment: string[]; places: Place[]; kind: 'strength' | 'bodyweight' | 'cardio' | 'stretch'; unit: 'reps' | 'time' | 'distance'; tips?: string; custom?: boolean }
export interface WSet { reps?: number; weight?: number; sec?: number; km?: number; done?: boolean }
export interface WorkoutEx { exId: ID; name: string; sets: WSet[]; note?: string }
export interface Workout { id: ID; date: string; start?: number; minutes: number; place: Place; type: string; programId?: ID; dayId?: ID; exercises: WorkoutEx[]; note: string; feel?: number; createdAt: number }
export interface ProgramDay { id: ID; title: string; exercises: { exId: ID; name: string; sets: number; reps: string; rest?: string; note?: string }[] }
export interface Program { id: ID; name: string; goal: string; place: Place; daysPerWeek: number; days: ProgramDay[]; active: boolean; byAi?: boolean; note: string; createdAt: number }
export interface BodyLog { id: ID; date: string; weight?: number; fat?: number; waist?: number; chest?: number; arm?: number; hips?: number; photoIds: ID[]; note: string }
export interface PR { id: ID; exId: ID; name: string; date: string; value: number; unit: 'kg' | 'reps' | 'sec' | 'km' | '1rm'; prev?: number; story: string; workoutId?: ID }
export interface FoodItem { id: ID; name: string; kcal: number; p: number; f: number; c: number; per: 'g' | 'ml' | 'pcs'; pcsGrams?: number; source: 'base' | 'custom' | 'off'; brand?: string }
export interface Meal { id: ID; date: string; at: number; meal: 'breakfast' | 'lunch' | 'dinner' | 'snack'; foodId?: ID; name: string; amount: number; per: 'g' | 'ml' | 'pcs'; kcal: number; p: number; f: number; c: number }
export interface WaterLog { id: ID; date: string; at: number; ml: number }
export interface FitnessSettings { inventory: string[]; defaultPlace: Place; weeklyMinutes: number; workoutsPerWeek: number; kcalGoal?: number; proteinGoal?: number; fatGoal?: number; carbGoal?: number; waterGoal: number; trackMacros: boolean }

/* ---------- ИИ ---------- */
export type AiSection = 'general' | 'work' | 'fun' | 'mind' | 'refs' | 'skills' | 'body' | 'review'
export interface AiProvider { id: ID; name: string; kind: 'anthropic' | 'openai' | 'cloud'; baseUrl: string; model: string; upstream?: 'anthropic' | 'openai' }
export interface AiMessage { role: 'user' | 'assistant'; content: string; at: number; applied?: boolean }
export interface AiChat { id: ID; section: AiSection; title: string; messages: AiMessage[]; createdAt: number; updatedAt: number }

/* ---------- Доработки: баги и улучшения ---------- */
export interface Issue {
  id: ID
  title: string
  kind: 'bug' | 'improvement' | 'idea'
  area: string            // 'app' (сама программа) | id проекта | название раздела
  severity: 'low' | 'mid' | 'high' | 'blocker'
  status: 'open' | 'progress' | 'done' | 'wontfix'
  steps: string           // как воспроизвести / что улучшить
  expected?: string
  mediaIds: ID[]
  createdAt: number
  doneAt?: number
  taskId?: ID
}

/* ---------- Режимы работы ---------- */
export interface WorkMode { id: ID; name: string; icon: string; color: string; projectIds: ID[]; categories: TaskCategory[]; quiet: boolean; tip: string }

/* ---------- Конфликты синхронизации ---------- */
export interface SyncConflict { id: ID; collection: string; itemId: ID; title: string; kept: 'local' | 'remote'; other: any; at: number }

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
  mode?: 'work' | 'fun' | 'mind' | 'refs' | 'skills' | 'body'
  autoUpdateCheck?: boolean
  profile?: Profile
  fitness?: FitnessSettings
  ai?: { providers: AiProvider[]; defaultId?: ID; perSection?: Partial<Record<AiSection, ID>> }
  tiers?: { id: string; label: string; color: string }[]
  words?: Record<string, string> // слово месяца «2026-12» и года «2026»
  modes?: WorkMode[]
  activeMode?: ID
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
  refs: RefItem[]
  learning: LearnItem[]
  practice: PracticeLog[]
  exercises: Exercise[]   // свои упражнения (база встроена в программу)
  workouts: Workout[]
  programs: Program[]
  body: BodyLog[]
  prs: PR[]
  foods: FoodItem[]       // свои и сохранённые из Open Food Facts продукты
  meals: Meal[]
  water: WaterLog[]
  aiChats: AiChat[]
  issues: Issue[]
  conflicts: SyncConflict[]
  deleted: Record<string, number>   // «надгробия» для синхронизации устройств
  stamps: Record<string, number>    // когда менялся каждый объект — для слияния устройств
  deviceId?: string
  savedAt?: number
}
