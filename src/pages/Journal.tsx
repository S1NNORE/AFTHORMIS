import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, Link2, Sparkles, X, CheckCircle2, Timer, Sunrise, Plus, Moon, Zap } from 'lucide-react'
import { Seg } from '../components/ui'
import SelfChats from './SelfChats'
import { occurrencesOn } from '../schedule'
import { pickData } from '../store'
import { useStore } from '../store'
import { Thumb, ProjBadge } from '../components/ui'
import { dayKey, parseDay, addDays, fmtDateLong, monthName, fmtHours, guessProject, scoreProject, fmtTime } from '../util'
import type { JournalEntry } from '../types'
import { uploadFiles } from './Gallery'

const FIELDS: [keyof JournalEntry, string, string][] = [
  ['summary', 'Итог дня', 'Коротко: каким был день, главное за сегодня'],
  ['done', 'Что сделал сегодня', 'Исправил систему hitbox, добавил анимацию…'],
  ['problems', 'Какие проблемы обнаружил', 'Луч проходит сквозь стены…'],
  ['decisions', 'Какие решения принял', 'Переношу Выживание в отдельный плейс'],
  ['next', 'Что дальше', 'Проверить переходы между атаками'],
  ['ideas', 'Какие идеи появились', 'Гатлинг в воздухе как фейерверк'],
  ['gratitude', 'Что порадовало', 'Мелочи тоже считаются'],
]

function autoLinks(text: string) {
  const s = useStore.getState()
  const low = text.toLowerCase().replace(/ё/g, 'е')
  const ents = s.entities.filter(e => low.includes(e.name.toLowerCase().slice(0, Math.max(4, e.name.length - 2))))
  const projs = s.projects.filter(p => scoreProject(text, p, s.entities) >= 2)
  const tasks = s.tasks.filter(t => {
    const words = t.title.toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter(w => w.length > 5)
    return words.length && words.filter(w => low.includes(w.slice(0, -2))).length >= Math.min(2, words.length)
  })
  return { ents, projs, tasks }
}

export default function Journal() {
  const s = useStore()
  const [tab, setTab] = useState<'diary' | 'chats'>((s.params.tab as any) || 'diary')
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Development journal</div><div className="h1" style={{ marginTop: 6 }}>{tab === 'diary' ? 'Ежедневник' : 'Диалоги с собой'}</div></div>
        <Seg value={tab} onChange={setTab} options={[['diary', 'Ежедневник'], ['chats', 'Диалоги с собой']]} />
      </div>
      {tab === 'diary' ? <Diary /> : <SelfChats />}
    </>
  )
}

function MoodChart({ points, wake }: { points: { at: number; value: number }[]; wake?: number }) {
  const all = [...(wake != null ? [{ at: 0, value: wake }] : []), ...points]
  if (all.length < 2) return null
  const w = 100 * (all.length - 1)
  return (
    <svg viewBox={`-10 -10 ${w + 20} 120`} style={{ width: '100%', height: 90 }} preserveAspectRatio="none">
      <path d={all.map((p, i) => `${i ? 'L' : 'M'}${i * 100},${100 - p.value}`).join(' ')} fill="none" stroke="#D4AF37" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {all.map((p, i) => <circle key={i} cx={i * 100} cy={100 - p.value} r="4" fill={i === 0 && wake != null ? '#9B7BFF' : '#D4AF37'} vectorEffect="non-scaling-stroke" />)}
    </svg>
  )
}

export function Diary() {
  const s = useStore()
  const [sel, setSel] = useState(s.params.date || dayKey())
  const [month, setMonth] = useState(() => { const d = parseDay(sel); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const j = s.journal.find(x => x.date === sel)
  const draft: JournalEntry = j || { id: '', date: sel, createdAt: Date.now(), mood: 60, drive: true, wordOfDay: '', eventOfDay: '', done: '', problems: '', decisions: '', next: '', ideas: '', linkedTaskIds: [], linkedEntityIds: [], linkedProjectIds: [], mediaIds: [] }

  const save = (patch: Partial<JournalEntry>) => {
    const next = { ...draft, ...patch }
    const txt = FIELDS.map(([k]) => next[k]).join('\n') + ' ' + next.eventOfDay
    const { ents, projs, tasks } = autoLinks(txt)
    const fromEnt = ents.map(e => e.projectId)
    s.upsertJournal({
      ...next,
      linkedEntityIds: [...new Set([...next.linkedEntityIds, ...ents.map(e => e.id)])],
      linkedProjectIds: [...new Set([...next.linkedProjectIds, ...projs.map(p => p.id), ...fromEnt])],
      linkedTaskIds: [...new Set([...next.linkedTaskIds, ...tasks.map(t => t.id)])],
    })
  }

  const first = (month.getDay() + 6) % 7
  const days = Array.from({ length: 42 }, (_, i) => addDays(month, i - first))
  const doneToday = s.tasks.filter(t => t.doneAt && dayKey(t.doneAt) === sel && t.history.length > 1)
  const sessToday = s.sessions.filter(x => dayKey(x.start) === sel)
  const moodColor = (m: number) => m >= 75 ? '#D4AF37' : m >= 55 ? '#9B7BFF' : m >= 35 ? '#5B6BFF' : '#FF5C5C'
  const linked = useMemo(() => ({
    e: s.entities.filter(e => draft.linkedEntityIds.includes(e.id)),
    p: s.projects.filter(p => draft.linkedProjectIds.includes(p.id)),
    t: s.tasks.filter(t => draft.linkedTaskIds.includes(t.id)),
  }), [draft, s.entities, s.projects, s.tasks])

  const [nowMood, setNowMood] = useState(65)
  const [nowNote, setNowNote] = useState('')
  const dayEvents = occurrencesOn(pickData(s), sel)
  const ml = draft.moodLog || []
  const avg = ml.length ? Math.round(ml.reduce((a, p) => a + p.value, 0) / ml.length) : draft.mood
  return (
    <>
      <div className="row" style={{ marginTop: -8, marginBottom: 14 }}><button className="btn sm" onClick={() => { setSel(dayKey()); setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) }}>Сегодня</button></div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(280px,360px) minmax(0,1fr)', alignItems: 'start' }}>
        <div className="col" style={{ gap: 16 }}>
          <div className="panel">
            <div className="row between" style={{ marginBottom: 12 }}>
              <button className="btn ghost icon sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
              <b style={{ fontFamily: 'var(--head)', letterSpacing: '.08em' }}>{monthName(month.getMonth())} {month.getFullYear()}</b>
              <button className="btn ghost icon sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
            </div>
            <div className="cal" style={{ marginBottom: 6 }}>{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => <div key={d} className="mute2" style={{ fontSize: 10.5, textAlign: 'center', fontWeight: 700 }}>{d}</div>)}</div>
            <div className="cal">
              {days.map(d => {
                const k = dayKey(d)
                const e = s.journal.find(x => x.date === k)
                const hasS = s.sessions.some(x => dayKey(x.start) === k)
                return (
                  <div key={k} className={`d${k === dayKey() ? ' today' : ''}${k === sel ? ' sel' : ''}${d.getMonth() !== month.getMonth() ? ' other' : ''}`} onClick={() => setSel(k)}
                    style={e ? { background: `linear-gradient(180deg, ${moodColor(e.mood)}22, transparent)` } : undefined}>
                    <span style={{ fontWeight: 700 }}>{d.getDate()}</span>
                    <div className="dots">{e && <i style={{ background: moodColor(e.mood) }} />}{hasS && <i style={{ background: 'var(--ok)' }} />}</div>
                  </div>
                )
              })}
            </div>
            <div className="row mute2" style={{ gap: 12, fontSize: 11, marginTop: 10 }}><span className="row" style={{ gap: 4 }}><i style={{ width: 6, height: 6, borderRadius: 3, background: 'var(--gold)' }} />запись</span><span className="row" style={{ gap: 4 }}><i style={{ width: 6, height: 6, borderRadius: 3, background: 'var(--ok)' }} />работа</span></div>
          </div>
          <div className="panel">
            <div className="h2" style={{ fontSize: 13, marginBottom: 10 }}>Последние записи</div>
            {s.journal.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map(e => (
              <div key={e.id} className="nav-item" onClick={() => { setSel(e.date); setMonth(new Date(parseDay(e.date).getFullYear(), parseDay(e.date).getMonth(), 1)) }}>
                <i style={{ width: 8, height: 8, borderRadius: 4, background: moodColor(e.mood) }} /><span className="mono" style={{ fontSize: 12 }}>{e.date.slice(5).split('-').reverse().join('.')}</span><span className="grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.wordOfDay || e.done.split('\n')[0]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="panel gothic" style={{ padding: 24 }}>
          <div className="row between wrap">
            <div><div className="eyebrow">{sel === dayKey() ? 'Сегодня' : sel < dayKey() ? 'Прошлое' : 'Будущее'}</div><div className="h1" style={{ fontSize: 22, marginTop: 4 }}>{fmtDateLong(parseDay(sel))}</div></div>
            <div className="row wrap" style={{ gap: 6 }}>
              {sessToday.length > 0 && <span className="tag"><Timer size={11} />{fmtHours(sessToday.reduce((a, x) => a + x.activeMs, 0))}</span>}
              {doneToday.length > 0 && <span className="tag" style={{ color: 'var(--ok)' }}><CheckCircle2 size={11} />{doneToday.length} задач</span>}
            </div>
          </div>

          <div className="grid g2" style={{ marginTop: 18 }}>
            <div className="panel" style={{ padding: 14, background: 'rgba(155,123,255,.06)', borderColor: 'rgba(155,123,255,.25)' }}>
              <div className="eyebrow row" style={{ gap: 6, color: '#B9A4FF' }}><Sunrise size={12} />Утро</div>
              <div className="field" style={{ marginTop: 10 }}><span>Как проснулся · <b style={{ color: moodColor(draft.wakeMood ?? 50) }}>{draft.wakeMood ?? '—'}</b></span><input type="range" className="mood" min={0} max={100} value={draft.wakeMood ?? 50} onChange={e => save({ wakeMood: +e.target.value })} /></div>
              <div className="grid g2" style={{ gap: 8, marginTop: 10 }}>
                <label className="field"><span>Подъём</span><input type="time" className="input" value={draft.wakeTime || ''} onChange={e => save({ wakeTime: e.target.value })} /></label>
                <label className="field"><span className="row" style={{ gap: 4 }}><Moon size={11} />Сон, ч</span><input type="number" step={0.5} min={0} max={16} className="input" value={draft.sleepHours ?? ''} onChange={e => save({ sleepHours: e.target.value ? +e.target.value : undefined })} /></label>
              </div>
            </div>
            <div className="panel" style={{ padding: 14 }}>
              <div className="eyebrow row" style={{ gap: 6 }}><Zap size={12} />Состояние</div>
              <div className="field" style={{ marginTop: 10 }}><span>Желание работать · <b className="gold">{draft.workDesire ?? (draft.drive ? 70 : 30)}</b></span><input type="range" className="mood" min={0} max={100} value={draft.workDesire ?? (draft.drive ? 70 : 30)} onChange={e => save({ workDesire: +e.target.value, drive: +e.target.value >= 50 })} /></div>
              <div className="field" style={{ marginTop: 10 }}><span>Энергия · <b className="gold">{draft.energy ?? 50}</b></span><input type="range" className="mood" min={0} max={100} value={draft.energy ?? 50} onChange={e => save({ energy: +e.target.value })} /></div>
            </div>
          </div>

          <div className="panel" style={{ marginTop: 14, padding: 14 }}>
            <div className="row between"><span className="eyebrow">Настроение в течение дня</span><span className="mute" style={{ fontSize: 12.5 }}>в среднем <b style={{ color: moodColor(avg) }}>{avg}</b></span></div>
            {!ml.length && <div className="field" style={{ marginTop: 8 }}><span>Самоощущение за день · <b style={{ color: moodColor(draft.mood) }}>{draft.mood}</b></span><input type="range" className="mood" min={0} max={100} value={draft.mood} onChange={e => save({ mood: +e.target.value })} /></div>}
            <MoodChart points={ml} wake={draft.wakeMood} />
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>{ml.map((p, i) => <span key={i} className="tag" title={p.note}>{fmtTime(p.at)} · <b style={{ color: moodColor(p.value) }}>{p.value}</b>{p.note ? ` · ${p.note.slice(0, 24)}` : ''}<X size={10} style={{ cursor: 'pointer' }} onClick={() => save({ moodLog: ml.filter((_, k) => k !== i) })} /></span>)}</div>
            {sel === dayKey() && (
              <div className="row wrap" style={{ marginTop: 10, gap: 8 }}>
                <input type="range" className="mood" style={{ flex: '1 1 140px' }} min={0} max={100} value={nowMood} onChange={e => setNowMood(+e.target.value)} />
                <b style={{ color: moodColor(nowMood), width: 28 }}>{nowMood}</b>
                <input className="input" style={{ flex: '2 1 180px' }} placeholder="почему так? (необязательно)" value={nowNote} onChange={e => setNowNote(e.target.value)} />
                <button className="btn sm gold" onClick={() => { s.logMood(nowMood, nowNote || undefined); setNowNote('') }}><Plus size={13} />Отметить сейчас</button>
              </div>
            )}
          </div>

          <div className="grid g2" style={{ marginTop: 14 }}>
            <label className="field"><span>Слово дня</span><input className="input" value={draft.wordOfDay} onChange={e => save({ wordOfDay: e.target.value })} placeholder="Миграция" /></label>
            <div className="field" style={{ gridColumn: '1 / -1' }}><span>Оценка дня · <b className="gold">{draft.dayRating ?? '—'}</b>/10</span><div className="row wrap" style={{ gap: 4 }}>{Array.from({ length: 10 }, (_, i) => i + 1).map(n => <button key={n} className="btn sm" style={{ minWidth: 34, ...(draft.dayRating === n ? { background: moodColor(n * 10), color: '#0A0A0A', borderColor: moodColor(n * 10) } : {}) }} onClick={() => save({ dayRating: n })}>{n}</button>)}</div></div>
            <label className="field"><span>Событие дня</span><input className="input" value={draft.eventOfDay} onChange={e => save({ eventOfDay: e.target.value })} placeholder="Начал вести несколько игр" /></label>
          </div>
          {dayEvents.length > 0 && <div className="row wrap" style={{ gap: 6, marginTop: 10 }}><span className="eyebrow" style={{ marginRight: 4 }}>По расписанию:</span>{dayEvents.map(o => <span key={o.ev.id} className="tag" style={{ cursor: 'pointer' }} onClick={() => s.go('schedule')}>{o.time ? o.time + ' ' : ''}{o.title}</span>)}</div>}

          <div className="col" style={{ gap: 14, marginTop: 18 }}>
            {FIELDS.map(([k, l, ph]) => (
              <label key={k} className="field"><span>{l}</span><textarea className="textarea" rows={k === 'done' || k === 'summary' ? 3 : 2} value={(draft[k] as string) || ''} placeholder={ph} onChange={e => save({ [k]: e.target.value } as any)} /></label>
            ))}
          </div>

          {doneToday.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 6 }}>Закрыто в этот день — автоматически</div>
              {doneToday.map(t => <div key={t.id} className="row mute" style={{ gap: 6, fontSize: 13, cursor: 'pointer' }} onClick={() => s.go('task', { id: t.id })}><CheckCircle2 size={13} color="var(--ok)" />{t.title}</div>)}
            </div>
          )}

          <div className="sep" />
          <div className="row between" style={{ marginBottom: 8 }}><span className="eyebrow row" style={{ gap: 6 }}><Link2 size={12} />Связано автоматически</span><span className="mute2 row" style={{ fontSize: 11.5, gap: 4 }}><Sparkles size={11} />по тексту записи</span></div>
          <div className="row wrap" style={{ gap: 6 }}>
            {linked.p.map(p => <span key={p.id} onClick={() => s.go('project', { id: p.id })} style={{ cursor: 'pointer' }}><ProjBadge p={p} /></span>)}
            {linked.e.map(e => <span key={e.id} className="tag gold" style={{ cursor: 'pointer' }} onClick={() => s.go('entity', { id: e.id })}>{e.name}<X size={10} onClick={ev => { ev.stopPropagation(); s.upsertJournal({ ...draft, linkedEntityIds: draft.linkedEntityIds.filter(x => x !== e.id) }) }} /></span>)}
            {linked.t.map(t => <span key={t.id} className="tag" style={{ cursor: 'pointer' }} onClick={() => s.go('task', { id: t.id })}>{t.title.slice(0, 40)}<X size={10} onClick={ev => { ev.stopPropagation(); s.upsertJournal({ ...draft, linkedTaskIds: draft.linkedTaskIds.filter(x => x !== t.id) }) }} /></span>)}
            {!linked.p.length && !linked.e.length && !linked.t.length && <span className="mute2" style={{ fontSize: 12.5 }}>Упомяни персонажа, систему или задачу — запись привяжется сама.</span>}
          </div>

          <div className="sep" />
          <div className="row between" style={{ marginBottom: 8 }}><span className="eyebrow">Скриншоты дня</span>
            <label className="btn sm"><ImagePlus size={13} />Добавить<input type="file" multiple accept="image/*,video/*" hidden onChange={async e => { const pr = linked.p[0]?.id || guessProject(draft.done, s.projects, s.entities)?.id; const ids = await uploadFiles(e.target.files!, { projectId: pr, takenAt: sel, caption: draft.wordOfDay || '' }); save({ mediaIds: [...draft.mediaIds, ...ids] }) }} /></label>
          </div>
          <div className="masonry" style={{ columns: '3 150px' }}>{draft.mediaIds.map(id => <div key={id} className="mcard" onClick={() => s.go('gallery', { open: id })}><Thumb id={id} /></div>)}</div>
        </div>
      </div>
    </>
  )
}

