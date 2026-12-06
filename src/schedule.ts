import type { AppData, CalEvent, Occurrence, SpecialDay, EventCategory } from './types'
import { parseDay, dayKey, addDays, isoWeek } from './util'

export const CAT_META: Record<EventCategory, { label: string; color: string; icon: string }> = {
  class: { label: 'Пара / урок', color: '#4FA8FF', icon: 'GraduationCap' },
  work: { label: 'Работа / проект', color: '#D4AF37', icon: 'Hammer' },
  reminder: { label: 'Напоминание', color: '#FF9F43', icon: 'AlarmClock' },
  sport: { label: 'Спорт', color: '#FF7A59', icon: 'Dumbbell' },
  life: { label: 'Жизнь', color: '#5FD3A3', icon: 'Sprout' },
  event: { label: 'Событие', color: '#9B7BFF', icon: 'Star' },
  other: { label: 'Другое', color: '#9096B2', icon: 'Feather' },
}
export const SPECIAL_META: Record<SpecialDay['kind'], { label: string; color: string }> = {
  holiday: { label: 'Праздник', color: '#FF5C5C' },
  weekend: { label: 'Выходной', color: '#5FD3A3' },
  vacation: { label: 'Каникулы / отпуск', color: '#4FA8FF' },
  sick: { label: 'Болею', color: '#9096B2' },
  custom: { label: 'Особый день', color: '#9B7BFF' },
}
export const WD_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

export const specialFor = (d: AppData, date: string) => d.specialDays.filter(s => s.from <= date && date <= s.to)

const monthsBetween = (a: Date, b: Date) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()

export function matches(ev: CalEvent, date: string): boolean {
  if (date < ev.date) return false
  const r = ev.recurrence
  if (r.until && date > r.until) return false
  const a = parseDay(ev.date), b = parseDay(date)
  const days = Math.round((+b - +a) / 864e5)
  const n = Math.max(1, r.interval || 1)
  switch (r.freq) {
    case 'none': return date === ev.date
    case 'daily': return days % n === 0
    case 'weekly': {
      const wds = r.byWeekday?.length ? r.byWeekday : [a.getDay()]
      if (!wds.includes(b.getDay())) return false
      const mondayA = addDays(a, -((a.getDay() + 6) % 7)), mondayB = addDays(b, -((b.getDay() + 6) % 7))
      const weeks = Math.round((+mondayB - +mondayA) / (7 * 864e5))
      if (weeks % n !== 0) return false
      if (r.weekParity) { const w = +isoWeek(b).split('W')[1]; if ((w % 2 === 1) !== (r.weekParity === 'odd')) return false }
      return true
    }
    case 'monthly': return b.getDate() === a.getDate() && monthsBetween(a, b) % n === 0
    case 'yearly': return b.getDate() === a.getDate() && b.getMonth() === a.getMonth() && (b.getFullYear() - a.getFullYear()) % n === 0
  }
}

export function occurrencesOn(d: AppData, date: string, includeSkipped = false): (Occurrence & { skipped?: string })[] {
  const special = specialFor(d, date)
  const out: (Occurrence & { skipped?: string })[] = []
  for (const ev of d.events) {
    if (!matches(ev, date)) continue
    const o = ev.exceptions[date] || {}
    let skipped: string | undefined
    if (o.skip) skipped = 'отменено'
    else if (ev.recurrence.freq !== 'none') {
      const sp = special.find(s => s.skipCategories.includes(ev.category) || (ev.skipOnSpecial && s.kind !== 'custom'))
      if (sp) skipped = sp.title || SPECIAL_META[sp.kind].label
    }
    if (skipped && !includeSkipped) continue
    out.push({ ev, date, time: o.time ?? ev.time, end: o.end ?? ev.end, title: o.title || ev.title, note: o.note, location: o.location ?? ev.location, moved: !!(o.time || o.title), skipped })
  }
  return out.sort((a, b) => (a.time || '00:00').localeCompare(b.time || '00:00'))
}

export function upcoming(d: AppData, days = 7, from = new Date()) {
  const res: Occurrence[] = []
  for (let i = 0; i < days; i++) res.push(...occurrencesOn(d, dayKey(addDays(from, i))))
  return res
}

export const toMin = (t?: string) => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : 0)
export const occStart = (o: Occurrence) => { const x = parseDay(o.date); if (o.time) x.setHours(+o.time.slice(0, 2), +o.time.slice(3, 5)); return x }

export function recurrenceText(ev: CalEvent) {
  const r = ev.recurrence
  if (r.freq === 'none') return 'один раз'
  const n = r.interval > 1 ? r.interval : 0
  const base = r.freq === 'daily' ? (n ? `каждые ${n} дн.` : 'каждый день')
    : r.freq === 'weekly' ? `${n ? `раз в ${n} нед.` : 'каждую неделю'}: ${(r.byWeekday?.length ? r.byWeekday : [parseDay(ev.date).getDay()]).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(w => WD_SHORT[w]).join(', ')}${r.weekParity ? (r.weekParity === 'odd' ? ' · нечётные недели' : ' · чётные недели') : ''}`
      : r.freq === 'monthly' ? (n ? `раз в ${n} мес.` : 'каждый месяц') : 'каждый год'
  return base + (r.until ? ` до ${r.until.split('-').reverse().join('.')}` : '')
}
