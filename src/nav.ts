export type SectionId = 'work' | 'fun' | 'mind' | 'refs' | 'skills' | 'body' | 'fixes'

export const NAV = [
  { id: 'dashboard', label: 'Панель', icon: 'Castle', group: 'main' },
  { id: 'projects', label: 'Проекты', icon: 'Layers', group: 'main' },
  { id: 'board', label: 'Задачи', icon: 'Target', group: 'main' },
  { id: 'schedule', label: 'Расписание', icon: 'CalendarCheck', group: 'main' },
  { id: 'focus', label: 'Фокус', icon: 'Timer', group: 'main' },
  { id: 'gallery', label: 'Галерея', icon: 'Images', group: 'main' },
  { id: 'plans', label: 'Планы', icon: 'Map', group: 'grow' },
  { id: 'review', label: 'Разбор недели', icon: 'ClipboardCheck', group: 'grow' },
  { id: 'timeline', label: 'Хроника', icon: 'History', group: 'grow' },
  { id: 'recap', label: 'Итоги', icon: 'Sparkles', group: 'grow' },
  { id: 'stats', label: 'Статистика', icon: 'Hourglass', group: 'grow' },
  { id: 'trophies', label: 'Достижения', icon: 'Trophy', group: 'grow' },
  { id: 'inbox', label: 'Входящие', icon: 'Inbox', group: 'tools' },
  { id: 'claude', label: 'Claude', icon: 'Bot', group: 'tools' },
  { id: 'settings', label: 'Настройки', icon: 'Cpu', group: 'tools' },
] as const

/** Разделы приложения. Пункты вида «route:tab» открывают вкладку раздела. */
export const SECTIONS: { id: SectionId; label: string; short: string; icon: string; color: string; home: string; nav: { id: string; label: string; icon: string }[] }[] = [
  { id: 'work', label: 'Работа и учёба', short: 'Работа', icon: 'Briefcase', color: '#D4AF37', home: 'dashboard', nav: [] },
  { id: 'fun', label: 'Досуг', short: 'Досуг', icon: 'Popcorn', color: '#F47521', home: 'fun:now', nav: [
    { id: 'fun:now', label: 'Сейчас', icon: 'Play' }, { id: 'fun:library', label: 'Библиотека', icon: 'Images' }, { id: 'fun:planned', label: 'Хочу', icon: 'Clock' },
    { id: 'fun:tier', label: 'Тир-лист', icon: 'Crown' }, { id: 'fun:thoughts', label: 'Отзывы и идеи', icon: 'Lightbulb' }, { id: 'fun:stats', label: 'Статистика', icon: 'Hourglass' }, { id: 'fun:ai', label: 'Поговорить', icon: 'Bot' },
  ] },
  { id: 'mind', label: 'Рассуждения и состояние', short: 'Мысли', icon: 'Brain', color: '#9B7BFF', home: 'mind:overview', nav: [
    { id: 'mind:overview', label: 'Состояние', icon: 'Heart' }, { id: 'mind:diary', label: 'Ежедневник', icon: 'NotebookPen' }, { id: 'mind:chats', label: 'Диалоги с собой', icon: 'Brain' },
    { id: 'mind:words', label: 'Слова', icon: 'Feather' }, { id: 'mind:memory', label: 'Память', icon: 'BookMarked' }, { id: 'review', label: 'Разбор недели', icon: 'ClipboardCheck' }, { id: 'timeline', label: 'Хроника', icon: 'History' }, { id: 'recap', label: 'Итоги', icon: 'Sparkles' }, { id: 'mind:ai', label: 'Поговорить', icon: 'Bot' },
  ] },
  { id: 'refs', label: 'Референсы', short: 'Рефы', icon: 'Film', color: '#4FA8FF', home: 'refs', nav: [{ id: 'refs', label: 'Все референсы', icon: 'Film' }] },
  { id: 'skills', label: 'Развитие навыков', short: 'Навыки', icon: 'GraduationCap', color: '#5FD3A3', home: 'skills', nav: [{ id: 'skills', label: 'Навыки и обучение', icon: 'GraduationCap' }, { id: 'trophies', label: 'Достижения', icon: 'Trophy' }, { id: 'plans', label: 'Планы', icon: 'Map' }] },
  { id: 'body', label: 'Физическая активность', short: 'Тело', icon: 'Dumbbell', color: '#FF5C5C', home: 'body:today', nav: [
    { id: 'body:today', label: 'Сегодня', icon: 'Flame' }, { id: 'body:workouts', label: 'Тренировки', icon: 'Dumbbell' }, { id: 'body:programs', label: 'Программы', icon: 'ScrollText' },
    { id: 'body:food', label: 'Питание', icon: 'Coffee' }, { id: 'body:body', label: 'Тело и форма', icon: 'PersonStanding' }, { id: 'body:records', label: 'Рекорды', icon: 'Trophy' },
    { id: 'body:exercises', label: 'Упражнения', icon: 'Box' }, { id: 'body:ai', label: 'Тренер ИИ', icon: 'Bot' },
  ] },
  { id: 'fixes', label: 'Доработки', short: 'Доработки', icon: 'Bug', color: '#FF6B6B', home: 'issues', nav: [{ id: 'issues', label: 'Баги и улучшения', icon: 'Bug' }] },
]

export const ROUTE_SECTION: Record<string, SectionId> = {
  fun: 'fun', title: 'fun', issues: 'fixes', mind: 'mind', journal: 'mind', refs: 'refs', skills: 'skills', body: 'body',
  dashboard: 'work', projects: 'work', project: 'work', entity: 'work', board: 'work', task: 'work', focus: 'work', gallery: 'work', stats: 'work', inbox: 'work', claude: 'work',
}

export function goTo(go: (r: string, p?: Record<string, string>) => void, id: string) {
  const [r, tab] = id.split(':')
  go(r, tab ? { tab } : {})
}
