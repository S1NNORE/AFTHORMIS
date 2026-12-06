import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2, Repeat, Bell, MapPin, ImagePlus, BookMarked, CalendarOff, Star, X, CalendarX2 } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Modal, Seg, Empty, Thumb } from '../components/ui'
import { Icon } from '../components/icons'
import type { CalEvent, EventCategory, Occurrence, Recurrence, SpecialDay } from '../types'
import { dayKey, parseDay, addDays, fmtDate, fmtDateLong, monthName } from '../util'
import { occurrencesOn, specialFor, CAT_META, SPECIAL_META, WD_SHORT, toMin, recurrenceText, occStart } from '../schedule'
import { uploadFiles } from './Gallery'
import { ImagePick } from '../components/ImagePick'

const HOUR_PX = 46

/* ---------------- Окно события ---------------- */
export function EventModal({ ev, date, init, onClose }: { ev?: CalEvent; date: string; init?: Partial<CalEvent>; onClose: () => void }) {
  const s = useStore()
  const isNew = !ev
  const [f, setF] = useState<Partial<CalEvent>>(ev || { title: '', description: '', date, time: '10:00', end: '11:00', category: 'event', recurrence: { freq: 'none', interval: 1 }, remindMin: 10, exceptions: {}, mediaIds: [], ...init })
  const ov = ev?.exceptions[date]
  const [onlyThis, setOnlyThis] = useState(false)
  const [tab, setTab] = useState<'event' | 'memory'>(s.params.memory && ev ? 'memory' : 'event')
  const past = ev ? occStart({ ev, date, time: ov?.time ?? ev.time, title: '' } as Occurrence) <= new Date() : false
  const mem = ev ? s.memories.find(m => m.eventId === ev.id && m.date === date) : undefined
  const [m, setM] = useState({ summary: mem?.summary || '', thoughts: mem?.thoughts || '', rating: mem?.rating || 0, mood: mem?.mood ?? 70 })
  const r = f.recurrence!
  const setR = (p: Partial<Recurrence>) => setF({ ...f, recurrence: { ...r, ...p } })
  const wdDefault = parseDay(f.date || date).getDay()

  const save = () => {
    if (!f.title?.trim()) return
    if (isNew) s.addEvent(f as any)
    else if (onlyThis && ev!.recurrence.freq !== 'none') s.setOverride(ev!.id, date, { title: f.title !== ev!.title ? f.title : undefined, time: f.time !== ev!.time ? f.time : undefined, end: f.end !== ev!.end ? f.end : undefined, location: f.location !== ev!.location ? f.location : undefined })
    else s.updateEvent(ev!.id, f)
    onClose()
  }
  const saveMemory = () => {
    s.upsertMemory({ eventId: ev!.id, date, title: ov?.title || ev!.title, summary: m.summary, thoughts: m.thoughts, rating: m.rating || undefined, mood: m.mood, mediaIds: mem?.mediaIds || [] })
    s.toast({ title: 'Сохранено на память', icon: 'BookMarked' }); onClose()
  }

  return (
    <Modal title={isNew ? 'Новое событие' : (ov?.title || ev!.title)} onClose={onClose} foot={tab === 'event' ? <>
      {!isNew && ev!.recurrence.freq !== 'none' && <button className="btn" onClick={() => { s.setOverride(ev!.id, date, ov?.skip ? { skip: false } : { skip: true }); onClose() }}><CalendarX2 size={14} />{ov?.skip ? 'Вернуть в этот день' : 'Отменить только в этот день'}</button>}
      {!isNew && <button className="btn danger" onClick={() => { if (confirm(ev!.recurrence.freq !== 'none' ? 'Удалить всю серию событий?' : 'Удалить событие?')) { s.deleteEvent(ev!.id); onClose() } }}><Trash2 size={14} /></button>}
      <span className="grow" />
      <button className="btn gold" onClick={save}>Сохранить</button>
    </> : <button className="btn gold" onClick={saveMemory}><BookMarked size={14} />Сохранить на память</button>}>
      {!isNew && <div style={{ marginBottom: 14 }}><Seg value={tab} onChange={setTab} options={[['event', 'Событие'], ['memory', past ? 'Итог и мысли' : 'Итог (после события)']]} /></div>}

      {tab === 'event' && (
        <div className="col" style={{ gap: 12 }}>
          <input className="input" style={{ fontSize: 17, fontWeight: 700 }} autoFocus={isNew} placeholder="Название: Матанализ, Тренировка, Позвонить маме…" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
          <div className="row wrap" style={{ gap: 6 }}>
            {(Object.keys(CAT_META) as EventCategory[]).map(c => <span key={c} className={`pick${f.category === c ? ' on' : ''}`} onClick={() => setF({ ...f, category: c, ...(c === 'class' ? { skipOnSpecial: true } : {}) })}><Icon name={CAT_META[c].icon} size={11} style={{ marginRight: 4, verticalAlign: -1, color: CAT_META[c].color }} />{CAT_META[c].label}</span>)}
          </div>
          <div className="grid g3">
            <label className="field"><span>{r.freq === 'none' ? 'Дата' : 'Начиная с'}</span><input type="date" className="input" value={f.date} disabled={onlyThis} onChange={e => setF({ ...f, date: e.target.value })} /></label>
            <label className="field"><span>Начало</span><input type="time" className="input" value={f.time || ''} onChange={e => setF({ ...f, time: e.target.value || undefined })} /></label>
            <label className="field"><span>Конец</span><input type="time" className="input" value={f.end || ''} onChange={e => setF({ ...f, end: e.target.value || undefined })} /></label>
          </div>
          {!isNew && ev!.recurrence.freq !== 'none' && (
            <div className="seg"><button className={!onlyThis ? 'on' : ''} onClick={() => setOnlyThis(false)}>Менять всю серию</button><button className={onlyThis ? 'on' : ''} onClick={() => setOnlyThis(true)}>Только {fmtDate(date)}</button></div>
          )}
          {!onlyThis && <>
            <div className="field"><span className="row" style={{ gap: 6 }}><Repeat size={12} />Повтор</span>
              <Seg value={r.freq} onChange={v => setR({ freq: v, byWeekday: v === 'weekly' ? (r.byWeekday?.length ? r.byWeekday : [wdDefault]) : undefined })} options={[['none', 'Нет'], ['daily', 'Каждый день'], ['weekly', 'По неделям'], ['monthly', 'Ежемесячно'], ['yearly', 'Ежегодно']]} />
            </div>
            {r.freq === 'weekly' && (
              <div className="row wrap" style={{ gap: 6 }}>
                {[1, 2, 3, 4, 5, 6, 0].map(w => <span key={w} className={`pick${r.byWeekday?.includes(w) ? ' on' : ''}`} style={{ minWidth: 40, textAlign: 'center' }} onClick={() => setR({ byWeekday: r.byWeekday?.includes(w) ? r.byWeekday.filter(x => x !== w) : [...(r.byWeekday || []), w] })}>{WD_SHORT[w]}</span>)}
                <select className="select" style={{ width: 'auto', padding: '4px 28px 4px 10px' }} value={r.weekParity || ''} onChange={e => setR({ weekParity: (e.target.value || undefined) as any })}><option value="">все недели</option><option value="odd">нечётные (числитель)</option><option value="even">чётные (знаменатель)</option></select>
              </div>
            )}
            {r.freq !== 'none' && (
              <div className="grid g2">
                <label className="field"><span>Интервал</span><input type="number" min={1} className="input" value={r.interval} onChange={e => setR({ interval: Math.max(1, +e.target.value) })} /></label>
                <label className="field"><span>До даты (конец семестра)</span><input type="date" className="input" value={r.until || ''} onChange={e => setR({ until: e.target.value || undefined })} /></label>
              </div>
            )}
            {r.freq !== 'none' && <label className="row" style={{ gap: 8, cursor: 'pointer', fontSize: 13 }}><input type="checkbox" checked={!!f.skipOnSpecial} onChange={e => setF({ ...f, skipOnSpecial: e.target.checked })} style={{ accentColor: '#D4AF37' }} />Не проводить в праздники, выходные и каникулы</label>}
          </>}
          <div className="grid g2">
            <label className="field"><span className="row" style={{ gap: 5 }}><Bell size={12} />Напомнить</span><select className="select" value={f.remindMin ?? -1} onChange={e => setF({ ...f, remindMin: +e.target.value < 0 ? undefined : +e.target.value })}>{[[-1, 'не напоминать'], [0, 'в момент начала'], [5, 'за 5 минут'], [10, 'за 10 минут'], [15, 'за 15 минут'], [30, 'за 30 минут'], [60, 'за час'], [120, 'за 2 часа'], [1440, 'за день']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="field"><span className="row" style={{ gap: 5 }}><MapPin size={12} />Место</span><input className="input" value={f.location || ''} placeholder="Ауд. 305 / Discord" onChange={e => setF({ ...f, location: e.target.value })} /></label>
          </div>
          <label className="field"><span>Проект (необязательно)</span><select className="select" value={f.projectId || ''} onChange={e => setF({ ...f, projectId: e.target.value || undefined })}><option value="">—</option>{s.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="field"><span>Описание / что делать</span><textarea className="textarea" rows={3} value={f.description} placeholder="Подготовить доклад, взять ноутбук…" onChange={e => setF({ ...f, description: e.target.value })} /></label>
          <div className="field"><span>Обложка события</span><div className="row" style={{ gap: 10 }}>{f.cover && <div style={{ width: 120, height: 68, borderRadius: 8, overflow: 'hidden' }}><Thumb id={f.cover} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>}<ImagePick small value={f.cover} onChange={(id, color) => setF({ ...f, cover: id, color: id ? color || f.color : f.color })}>{f.cover ? 'Сменить' : 'Выбрать'}</ImagePick>
            <input type="color" title="Цвет события" value={f.color || CAT_META[f.category || 'event'].color} onChange={e => setF({ ...f, color: e.target.value })} style={{ width: 36, height: 30, background: 'none', border: 0 }} /></div></div>
          {!isNew && (
            <div className="field"><span>Фото</span>
              <div className="row wrap" style={{ gap: 8 }}>
                {ev!.mediaIds.map(id => <div key={id} style={{ width: 90, height: 64, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}><Thumb id={id} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>)}
                <label className="btn sm"><ImagePlus size={13} />Добавить<input type="file" accept="image/*,video/*" multiple hidden onChange={async e => { const ids = await uploadFiles(e.target.files!, { projectId: ev!.projectId, caption: ev!.title, takenAt: date, tags: ['событие'] }); s.updateEvent(ev!.id, { mediaIds: [...ev!.mediaIds, ...ids] }) }} /></label>
              </div>
            </div>
          )}
          {!isNew && <div className="mute2" style={{ fontSize: 12 }}>{recurrenceText(ev!)}{Object.keys(ev!.exceptions).length ? ` · изменений в отдельные дни: ${Object.keys(ev!.exceptions).length}` : ''}</div>}
        </div>
      )}

      {tab === 'memory' && ev && (
        <div className="col" style={{ gap: 12 }}>
          {!past && <div className="mute" style={{ fontSize: 13 }}>Событие ещё не прошло, но записать ожидания можно уже сейчас.</div>}
          <div className="eyebrow">{fmtDateLong(parseDay(date))}</div>
          <label className="field"><span>Как прошло — итог</span><textarea className="textarea" rows={3} autoFocus value={m.summary} onChange={e => setM({ ...m, summary: e.target.value })} placeholder="Что было, что получилось" /></label>
          <label className="field"><span>Размышления</span><textarea className="textarea" rows={4} value={m.thoughts} onChange={e => setM({ ...m, thoughts: e.target.value })} placeholder="Что понял, что запомнить, что сделать иначе" /></label>
          <div className="grid g2">
            <div className="field"><span>Оценка</span><div className="row" style={{ gap: 3 }}>{[1, 2, 3, 4, 5].map(n => <Star key={n} size={22} style={{ cursor: 'pointer' }} fill={m.rating >= n ? 'var(--gold)' : 'none'} color="var(--gold)" onClick={() => setM({ ...m, rating: n })} />)}</div></div>
            <div className="field"><span>Настроение · {m.mood}</span><input type="range" className="mood" min={0} max={100} value={m.mood} onChange={e => setM({ ...m, mood: +e.target.value })} /></div>
          </div>
          {mem && <div className="field"><span>Фото на память</span>
            <div className="row wrap" style={{ gap: 8 }}>
              {mem.mediaIds.map(id => <div key={id} style={{ width: 110, height: 76, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}><Thumb id={id} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>)}
              <label className="btn sm"><ImagePlus size={13} />Добавить<input type="file" accept="image/*,video/*" multiple hidden onChange={async e => { const ids = await uploadFiles(e.target.files!, { caption: mem.title, takenAt: date, tags: ['память'] }); s.upsertMemory({ ...mem, mediaIds: [...mem.mediaIds, ...ids] }) }} /></label>
            </div></div>}
          {!mem && <div className="mute2" style={{ fontSize: 12 }}>Фото можно прикрепить после первого сохранения.</div>}
        </div>
      )}
    </Modal>
  )
}

/* ---------------- Особые дни ---------------- */
function SpecialModal({ onClose, date }: { onClose: () => void; date: string }) {
  const s = useStore()
  const [f, setF] = useState<Omit<SpecialDay, 'id'>>({ from: date, to: date, kind: 'holiday', title: '', skipCategories: ['class'] })
  return (
    <Modal title="Особые дни" onClose={onClose} foot={<button className="btn gold" onClick={() => { s.addSpecialDay({ ...f, title: f.title || SPECIAL_META[f.kind].label, to: f.to < f.from ? f.from : f.to }); onClose() }}>Добавить</button>}>
      <div className="col" style={{ gap: 12 }}>
        <Seg value={f.kind} onChange={k => setF({ ...f, kind: k })} options={Object.entries(SPECIAL_META).map(([k, v]) => [k, v.label]) as any} />
        <label className="field"><span>Название</span><input className="input" value={f.title} placeholder="Наурыз, Новый год, сессия…" onChange={e => setF({ ...f, title: e.target.value })} /></label>
        <div className="grid g2"><label className="field"><span>С</span><input type="date" className="input" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} /></label><label className="field"><span>По</span><input type="date" className="input" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} /></label></div>
        <div className="field"><span>Что отменяется в эти дни</span><div className="row wrap" style={{ gap: 6 }}>{(Object.keys(CAT_META) as EventCategory[]).map(c => <span key={c} className={`pick${f.skipCategories.includes(c) ? ' on' : ''}`} onClick={() => setF({ ...f, skipCategories: f.skipCategories.includes(c) ? f.skipCategories.filter(x => x !== c) : [...f.skipCategories, c] })}>{CAT_META[c].label}</span>)}</div></div>
        <div className="mute2" style={{ fontSize: 12 }}>Повторяющиеся события этих разделов не появятся в расписании. Разовые события остаются.</div>
        <div className="sep" />
        <div className="eyebrow">Уже добавлено</div>
        {s.specialDays.slice().sort((a, b) => a.from.localeCompare(b.from)).map(x => (
          <div key={x.id} className="row" style={{ gap: 8, fontSize: 13 }}><i style={{ width: 8, height: 8, borderRadius: 2, background: SPECIAL_META[x.kind].color }} /><b>{x.title}</b><span className="mute">{fmtDate(x.from)}{x.to !== x.from ? ` — ${fmtDate(x.to)}` : ''}</span><span className="grow" /><button className="btn ghost icon sm" onClick={() => s.deleteSpecialDay(x.id)}><X size={12} /></button></div>
        ))}
      </div>
    </Modal>
  )
}

function OccBlock({ o, onClick, compact }: { o: Occurrence & { skipped?: string }; onClick: () => void; compact?: boolean }) {
  const s = useStore()
  const c = o.ev.color || CAT_META[o.ev.category].color
  const mem = s.memories.some(m => m.eventId === o.ev.id && m.date === o.date)
  return (
    <div onClick={e => { e.stopPropagation(); onClick() }} title={o.title}
      style={{ borderLeft: `3px solid ${c}`, background: c + (o.skipped ? '08' : '1f'), borderRadius: 7, padding: compact ? '3px 7px' : '6px 9px', cursor: 'pointer', overflow: 'hidden', height: '100%', opacity: o.skipped ? .5 : 1, textDecoration: o.skipped ? 'line-through' : '' }}>
      <div style={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.title}{mem && ' ✦'}</div>
      {!compact && <div className="mute" style={{ fontSize: 11 }}>{o.time ? `${o.time}${o.end ? '–' + o.end : ''}` : 'весь день'}{o.location ? ` · ${o.location}` : ''}{o.ev.recurrence.freq !== 'none' ? ' ↻' : ''}{o.moved ? ' ✎' : ''}</div>}
    </div>
  )
}

export default function Schedule() {
  const s = useStore()
  const d = pickData(s)
  const [view, setView] = useState<'week' | 'day' | 'month' | 'memories'>('week')
  const [cur, setCur] = useState(new Date())
  const [open, setOpen] = useState<{ ev?: CalEvent; date: string; init?: Partial<CalEvent> } | null>(null)
  const [special, setSpecial] = useState(false)
  const today = dayKey()
  const startH = toMin(s.settings.dayStart || '07:00') / 60, endH = toMin(s.settings.dayEnd || '23:00') / 60
  const monday = addDays(cur, -((cur.getDay() + 6) % 7))
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const shift = (n: number) => setCur(view === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + n, 1) : addDays(cur, view === 'day' ? n : 7 * n))
  const [now] = useState(() => new Date())

  const title = view === 'month' ? `${monthName(cur.getMonth())} ${cur.getFullYear()}` : view === 'day' ? fmtDateLong(cur) : `${fmtDate(dayKey(week[0]))} — ${fmtDate(dayKey(week[6]))}`

  const DayCol = ({ date, wide }: { date: Date; wide?: boolean }) => {
    const k = dayKey(date)
    const occ = occurrencesOn(d, k, true)
    const timed = occ.filter(o => o.time), allDay = occ.filter(o => !o.time)
    const sp = specialFor(d, k)
    return (
      <div style={{ flex: 1, minWidth: wide ? 0 : 110, borderLeft: '1px solid var(--line)' }}>
        <div style={{ height: 54, padding: '6px 8px', borderBottom: '1px solid var(--line)', background: k === today ? 'var(--gold-dim)' : sp[0] ? SPECIAL_META[sp[0].kind].color + '12' : undefined, cursor: 'pointer' }} onClick={() => { setCur(date); setView('day') }}>
          <div className="row between"><span className="eyebrow" style={{ color: k === today ? 'var(--gold)' : undefined }}>{WD_SHORT[date.getDay()]}</span><b style={{ font: '700 16px var(--head)', color: k === today ? 'var(--gold2)' : undefined }}>{date.getDate()}</b></div>
          {sp[0] && <div style={{ fontSize: 10.5, color: SPECIAL_META[sp[0].kind].color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sp[0].title}</div>}
        </div>
        <div style={{ height: 30, padding: 3, borderBottom: '1px solid var(--line)', display: 'flex', gap: 3, overflow: 'hidden' }}>
          {allDay.map(o => <div key={o.ev.id} style={{ height: 22, flex: 1, minWidth: 0 }}><OccBlock o={o} compact onClick={() => setOpen({ ev: o.ev, date: k })} /></div>)}
        </div>
        <div style={{ position: 'relative', height: (endH - startH) * HOUR_PX }} onClick={e => {
          const y = e.clientY - (e.currentTarget as HTMLElement).getBoundingClientRect().top
          const h = Math.floor(startH + y / HOUR_PX), mm = (y % HOUR_PX) > HOUR_PX / 2 ? '30' : '00'
          const t = `${String(h).padStart(2, '0')}:${mm}`
          setOpen({ date: k, init: { date: k, time: t, end: `${String(Math.min(23, h + 1)).padStart(2, '0')}:${mm}` } })
        }}>
          {Array.from({ length: endH - startH }, (_, i) => <div key={i} style={{ position: 'absolute', top: i * HOUR_PX, left: 0, right: 0, borderTop: '1px dashed rgba(38,44,74,.6)' }} />)}
          {k === today && now.getHours() >= startH && now.getHours() < endH && <div style={{ position: 'absolute', left: 0, right: 0, top: (now.getHours() + now.getMinutes() / 60 - startH) * HOUR_PX, height: 2, background: 'var(--bad)', zIndex: 3, boxShadow: '0 0 8px var(--bad)' }} />}
          {timed.map(o => {
            const st = Math.max(startH * 60, toMin(o.time)), en = Math.max(st + 25, o.end ? toMin(o.end) : st + 60)
            return <div key={o.ev.id} style={{ position: 'absolute', left: 3, right: 3, top: ((st / 60) - startH) * HOUR_PX + 1, height: ((en - st) / 60) * HOUR_PX - 2, zIndex: 2 }}><OccBlock o={o} compact={en - st < 45} onClick={() => setOpen({ ev: o.ev, date: k })} /></div>
          })}
        </div>
      </div>
    )
  }

  const monthCells = useMemo(() => {
    const first = new Date(cur.getFullYear(), cur.getMonth(), 1)
    const off = (first.getDay() + 6) % 7
    return Array.from({ length: 42 }, (_, i) => addDays(first, i - off))
  }, [cur])

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Тайм-менеджмент</div><div className="h1" style={{ marginTop: 6 }}>Расписание</div></div>
        <div className="row wrap">
          <Seg value={view} onChange={setView} options={[['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц'], ['memories', <span className="row" style={{ gap: 5 }}><BookMarked size={13} />Память</span>]]} />
          <button className="btn" onClick={() => setSpecial(true)}><CalendarOff size={14} />Особые дни</button>
          <button className="btn gold" onClick={() => setOpen({ date: dayKey(cur) })}><Plus size={15} />Событие</button>
        </div>
      </div>

      {view !== 'memories' && (
        <div className="row between" style={{ marginBottom: 14 }}>
          <div className="row"><button className="btn icon" onClick={() => shift(-1)}><ChevronLeft size={16} /></button><button className="btn sm" onClick={() => setCur(new Date())}>Сегодня</button><button className="btn icon" onClick={() => shift(1)}><ChevronRight size={16} /></button></div>
          <b style={{ font: '700 16px var(--head)', letterSpacing: '.06em' }}>{title}</b>
          <span className="mute2 hide-m" style={{ fontSize: 12 }}>клик по пустому месту — новое событие</span>
        </div>
      )}

      {(view === 'week' || view === 'day') && (
        <div className="panel" style={{ padding: 0, overflow: 'auto' }}>
          <div style={{ display: 'flex', minWidth: view === 'week' ? 860 : 0 }}>
            <div style={{ width: 52, flex: 'none' }}>
              <div style={{ height: 54, borderBottom: '1px solid var(--line)' }} /><div style={{ height: 30, borderBottom: '1px solid var(--line)', fontSize: 9.5, padding: '8px 4px', whiteSpace: 'nowrap', overflow: 'hidden' }} className="mute2">весь день</div>
              <div style={{ position: 'relative', height: (endH - startH) * HOUR_PX }}>{Array.from({ length: endH - startH }, (_, i) => <div key={i} className="mono mute2" style={{ position: 'absolute', top: i ? i * HOUR_PX - 7 : 3, right: 8, fontSize: 10.5 }}>{String(startH + i).padStart(2, '0')}:00</div>)}</div>
            </div>
            {(view === 'week' ? week : [cur]).map(dt => <DayCol key={dayKey(dt)} date={dt} wide={view === 'day'} />)}
          </div>
        </div>
      )}

      {view === 'day' && (() => {
        const k = dayKey(cur)
        const mems = s.memories.filter(m => m.date === k)
        return mems.length ? <div className="panel" style={{ marginTop: 16 }}><div className="h2" style={{ fontSize: 13, marginBottom: 10 }}>Память этого дня</div>{mems.map(m => <div key={m.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}><b>{m.title}</b> <span className="gold">{'★'.repeat(m.rating || 0)}</span><div className="mute" style={{ fontSize: 13 }}>{m.summary}</div></div>)}</div> : null
      })()}

      {view === 'month' && (
        <div className="panel">
          <div className="cal" style={{ marginBottom: 6 }}>{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(x => <div key={x} className="mute2" style={{ fontSize: 11, textAlign: 'center', fontWeight: 700 }}>{x}</div>)}</div>
          <div className="cal">
            {monthCells.map(dt => {
              const k = dayKey(dt)
              const occ = occurrencesOn(d, k)
              const sp = specialFor(d, k)[0]
              return (
                <div key={k} className={`d${k === today ? ' today' : ''}${dt.getMonth() !== cur.getMonth() ? ' other' : ''}`} style={{ aspectRatio: 'auto', minHeight: 96, justifyContent: 'flex-start', gap: 3, background: sp ? SPECIAL_META[sp.kind].color + '14' : undefined }} onClick={() => { setCur(dt); setView('day') }}>
                  <div className="row between"><b>{dt.getDate()}</b>{sp && <span style={{ fontSize: 9.5, color: SPECIAL_META[sp.kind].color, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', maxWidth: '70%' }}>{sp.title}</span>}</div>
                  {occ.slice(0, 3).map(o => <div key={o.ev.id} style={{ fontSize: 10.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', borderLeft: `2px solid ${o.ev.color || CAT_META[o.ev.category].color}`, paddingLeft: 4 }}>{o.time && <span className="mute2">{o.time} </span>}{o.title}</div>)}
                  {occ.length > 3 && <div className="mute2" style={{ fontSize: 10 }}>+{occ.length - 3}</div>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {view === 'memories' && (
        s.memories.length ? (
          <div style={{ position: 'relative', paddingLeft: 26 }}>
            <div style={{ position: 'absolute', left: 8, top: 0, bottom: 0, width: 1, background: 'linear-gradient(var(--gold), var(--line))' }} />
            {s.memories.slice().sort((a, b) => b.date.localeCompare(a.date)).map(m => {
              const ev = s.events.find(e => e.id === m.eventId)
              return (
                <div key={m.id} className="panel" style={{ marginBottom: 14, position: 'relative', cursor: ev ? 'pointer' : 'default' }} onClick={() => ev && setOpen({ ev, date: m.date })}>
                  <span style={{ position: 'absolute', left: -23, top: 22, width: 10, height: 10, transform: 'rotate(45deg)', background: 'var(--gold)' }} />
                  <div className="row between"><div><div className="eyebrow">{fmtDateLong(parseDay(m.date))}</div><div className="h3" style={{ marginTop: 3 }}>{m.title}</div></div><span className="gold" style={{ fontSize: 16 }}>{'★'.repeat(m.rating || 0)}</span></div>
                  {m.summary && <div style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{m.summary}</div>}
                  {m.thoughts && <div className="mute" style={{ marginTop: 6, whiteSpace: 'pre-wrap', fontStyle: 'italic' }}>«{m.thoughts}»</div>}
                  {m.mediaIds.length > 0 && <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>{m.mediaIds.map(id => <div key={id} style={{ width: 150, height: 100, borderRadius: 8, overflow: 'hidden' }}><Thumb id={id} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>)}</div>}
                </div>
              )
            })}
          </div>
        ) : <Empty icon="BookMarked" title="Здесь будут воспоминания" text="Открой прошедшее событие → «Итог и мысли». Итоги сохраняются сюда навсегда." />
      )}

      {open && <EventModal ev={open.ev ? s.events.find(e => e.id === open.ev!.id) : undefined} date={open.date} init={open.init} onClose={() => setOpen(null)} />}
      {special && <SpecialModal date={dayKey(cur)} onClose={() => setSpecial(false)} />}
    </>
  )
}

