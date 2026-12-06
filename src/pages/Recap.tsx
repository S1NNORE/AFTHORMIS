import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, Grid3x3 } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Seg } from '../components/ui'
import type { AppData } from '../types'
import { dayKey, parseDay, fmtHours, monthName, addDays } from '../util'
import { KIND, VIBES, fmtMin } from './Fun'

type Period = 'week' | 'month' | 'year'

function range(p: Period, offset: number) {
  const n = new Date()
  if (p === 'week') { const mon = addDays(n, -((n.getDay() + 6) % 7) + offset * 7); mon.setHours(0, 0, 0, 0); return [mon, addDays(mon, 7)] as const }
  if (p === 'month') return [new Date(n.getFullYear(), n.getMonth() + offset, 1), new Date(n.getFullYear(), n.getMonth() + offset + 1, 1)] as const
  return [new Date(n.getFullYear() + offset, 0, 1), new Date(n.getFullYear() + offset + 1, 0, 1)] as const
}
const words = (s?: string) => (s || '').split(/\s+/).filter(Boolean).length

function compute(d: AppData, from: Date, to: Date) {
  const a = +from, b = +to
  const inR = (t: number) => t >= a && t < b
  const inD = (k: string) => { const t = +parseDay(k); return t >= a && t < b }
  const sess = d.sessions.filter(s => inR(s.start))
  const ms = sess.reduce((x, s) => x + s.activeMs, 0)
  const brk = sess.reduce((x, s) => x + s.breakMs, 0)
  const byP = d.projects.map(p => ({ p, ms: sess.filter(s => s.projectId === p.id).reduce((x, s) => x + s.activeMs, 0) })).filter(x => x.ms).sort((x, y) => y.ms - x.ms)
  const byDay = new Map<string, number>(); for (const s of sess) byDay.set(dayKey(s.start), (byDay.get(dayKey(s.start)) || 0) + s.activeMs)
  const bestDay = [...byDay.entries()].sort((x, y) => y[1] - x[1])[0]
  const hours = Array(24).fill(0); for (const s of sess) hours[new Date(s.start).getHours()] += s.activeMs
  const peak = hours.indexOf(Math.max(...hours))
  const tasks = d.tasks.filter(t => t.doneAt && inR(t.doneAt) && t.history.length > 1)
  const cats = new Map<string, number>(); for (const t of tasks) cats.set(t.category, (cats.get(t.category) || 0) + 1)
  const topCat = [...cats.entries()].sort((x, y) => y[1] - x[1])[0]
  const J = d.journal.filter(j => inD(j.date)).sort((x, y) => x.date.localeCompare(y.date))
  const moods = J.map(j => j.mood)
  const avgMood = moods.length ? Math.round(moods.reduce((x, y) => x + y, 0) / moods.length) : undefined
  const wakes = J.map(j => j.wakeMood).filter((x): x is number => x != null)
  const sleeps = J.map(j => j.sleepHours).filter((x): x is number => x != null)
  const half = Math.floor(moods.length / 2)
  const trend = moods.length >= 4 ? (moods.slice(half).reduce((x, y) => x + y, 0) / (moods.length - half)) - (moods.slice(0, half).reduce((x, y) => x + y, 0) / half) : 0
  const bestMood = J.slice().sort((x, y) => y.mood - x.mood)[0]
  const desire = J.map(j => j.workDesire).filter((x): x is number => x != null)
  const msgs = d.chats.flatMap(c => c.messages).filter(m => inR(m.at))
  const ideasJ = J.reduce((x, j) => x + (j.ideas || '').split('\n').filter(l => l.trim()).length, 0)
  const ideasN = d.notes.filter(n => n.kind === 'idea' && inR(n.createdAt)).length
  const ideasT = d.titles.reduce((x, t) => x + t.ideas.filter(i => inR(i.at)).length, 0)
  const wordsN = J.reduce((x, j) => x + words(j.done) + words(j.summary) + words(j.ideas) + words(j.problems) + words(j.decisions) + words(j.next), 0) + msgs.reduce((x, m) => x + words(m.text), 0)
  const funLogs = d.titles.flatMap(t => t.log.filter(l => inR(l.at)).map(l => ({ ...l, t })))
  const funMin = funLogs.reduce((x, l) => x + (l.minutes || 0), 0)
  const funDone = d.titles.filter(t => t.finishedAt && inD(t.finishedAt))
  const funTop = (() => { const m = new Map<string, number>(); for (const l of funLogs) m.set(l.t.id, (m.get(l.t.id) || 0) + (l.minutes || 1)); const id = [...m.entries()].sort((x, y) => y[1] - x[1])[0]?.[0]; return d.titles.find(t => t.id === id) })()
  const vibeC = new Map<string, number>(); for (const l of funLogs) if (l.vibe) vibeC.set(l.vibe, (vibeC.get(l.vibe) || 0) + 1)
  const topVibe = [...vibeC.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] as keyof typeof VIBES | undefined
  const mem = d.memories.filter(m => inD(m.date))
  const days = Math.max(1, Math.round((Math.min(b, Date.now()) - a) / 864e5))
  const activeDays = new Set([...byDay.keys(), ...J.map(j => j.date)]).size
  return { ms, brk, sess, byP, bestDay, peak, tasks, topCat, J, avgMood, wakes, sleeps, trend, bestMood, desire, msgs, ideas: ideasJ + ideasN + ideasT, wordsN, funMin, funDone, funTop, topVibe, mem, days, activeDays, hoursArr: hours }
}

const persona = (h: number) => h < 5 ? ['Ночной кодер', 'Пока все спят, ты строишь миры'] : h < 11 ? ['Утренний стратег', 'Лучшие идеи приходят с рассветом'] : h < 17 ? ['Дневной трудяга', 'Стабильный ритм — твоя суперсила'] : h < 22 ? ['Вечерний творец', 'Вечер — твоё время для шедевров'] : ['Полуночник', 'Последний коммит перед сном — святое']

export default function Recap() {
  const s = useStore()
  const d = pickData(s)
  const [period, setPeriod] = useState<Period>('month')
  const [off, setOff] = useState(0)
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(true)
  const [from, to] = range(period, off)
  const r = useMemo(() => compute(d, from, to), [d.sessions, d.tasks, d.journal, d.titles, d.chats, d.notes, d.memories, period, off])
  const [pf, pt] = range(period, off - 1)
  const prev = useMemo(() => compute(d, pf, pt), [d.sessions, period, off])
  const goal = s.settings.dailyGoalMinutes * 6e4
  const perDay = r.ms / r.days
  const label = period === 'year' ? `${from.getFullYear()} год` : period === 'month' ? `${monthName(from.getMonth())} ${from.getFullYear()}` : `Неделя с ${from.getDate()}.${from.getMonth() + 1}`
  const A = s.settings.theme?.accent || '#D4AF37'

  const tired = (perDay > goal * 1.25 && r.trend < -5) || (r.avgMood != null && r.avgMood < 45 && r.ms > 0) || r.brk / Math.max(1, r.ms + r.brk) < 0.05 && perDay > goal
  const verdict = r.ms === 0 && !r.J.length ? ['Тишина', 'В этом периоде пока нет данных. Запусти фокус-сессию или напиши в ежедневник — и итоги оживут.', '#646A88']
    : tired ? ['Пора отдохнуть', 'Ты много работал, а настроение и перерывы просели. Отдых — тоже часть разработки: вернёшься свежим.', '#9B7BFF']
      : perDay >= goal * 0.7 ? ['Ты был продуктивен', `В среднем ${fmtHours(perDay)} в день — это серьёзный темп. Гордись.`, '#5FD3A3']
        : ['Спокойный период', 'Темп ниже цели, но регулярность важнее рывков. Маленький шаг каждый день.', '#4FA8FF']

  type Slide = { bg: [string, string]; kicker: string; big: string; sub: string; extra?: JSX.Element }
  const slides: Slide[] = [
    { bg: [A, '#1B1030'], kicker: 'Твои итоги', big: label, sub: 'Посмотрим, каким был этот период', extra: <div className="wrap-sub" style={{ marginTop: 18, opacity: .7 }}>Нажимай, чтобы листать</div> },
    { bg: ['#FF6B35', '#2A0C3D'], kicker: 'Ты отработал', big: fmtHours(r.ms), sub: prev.ms ? `${r.ms >= prev.ms ? '▲' : '▼'} ${Math.abs(Math.round(((r.ms - prev.ms) / prev.ms) * 100))}% к прошлому периоду · ${r.sess.length} сессий` : `${r.sess.length} сессий · ${r.activeDays} активных дней` },
    { bg: [r.byP[0]?.p.color || A, '#0B1A2E'], kicker: 'Главный проект', big: r.byP[0]?.p.short || '—', sub: r.byP[0] ? `${r.byP[0].p.name} — ${Math.round((r.byP[0].ms / Math.max(1, r.ms)) * 100)}% всего времени` : 'Пока без сессий',
      extra: r.byP.length > 1 ? <div className="wrap-list">{r.byP.slice(0, 4).map((x, k) => <div key={x.p.id}><span className="n">{k + 1}</span><span className="grow" style={{ fontWeight: 700 }}>{x.p.name}</span><b>{fmtHours(x.ms)}</b></div>)}</div> : undefined },
    { bg: ['#3D8BFF', '#120C2E'], kicker: 'Твой ритм', big: persona(r.peak)[0], sub: `${persona(r.peak)[1]}. Пик — около ${r.peak}:00${r.bestDay ? `, самый мощный день — ${parseDay(r.bestDay[0]).getDate()} ${monthName(parseDay(r.bestDay[0]).getMonth()).toLowerCase()} (${fmtHours(r.bestDay[1])})` : ''}`,
      extra: <div className="bars" style={{ height: 70, width: 'min(520px,100%)', margin: '24px auto 0', gap: 3 }}>{r.hoursArr.map((v, k) => <div key={k} className="b"><i style={{ height: `${(v / Math.max(1, ...r.hoursArr)) * 100}%`, background: '#fff', opacity: k === r.peak ? 1 : .45 }} /></div>)}</div> },
    { bg: ['#5FD3A3', '#0A1F2A'], kicker: 'Закрыто задач', big: String(r.tasks.length), sub: r.topCat ? `Больше всего — ${r.topCat[0]} (${r.topCat[1]})` : 'Время закрывать задачи!' },
    { bg: ['#FFB347', '#3A0D2B'], kicker: 'Настроение', big: r.avgMood != null ? String(r.avgMood) : '—', sub: r.avgMood != null ? `в среднем из 100 · ${r.trend > 5 ? 'к концу периода стало лучше ↗' : r.trend < -5 ? 'к концу периода просело ↘' : 'ровно и стабильно'}${r.wakes.length ? ` · просыпался на ${Math.round(r.wakes.reduce((a, b) => a + b, 0) / r.wakes.length)}` : ''}${r.sleeps.length ? ` · спал ~${(r.sleeps.reduce((a, b) => a + b, 0) / r.sleeps.length).toFixed(1)} ч` : ''}` : 'Отмечай настроение в ежедневнике',
      extra: r.bestMood ? <div className="wrap-sub" style={{ marginTop: 18 }}>Лучший день: {parseDay(r.bestMood.date).getDate()} {monthName(parseDay(r.bestMood.date).getMonth()).toLowerCase()}{r.bestMood.wordOfDay ? ` — «${r.bestMood.wordOfDay}»` : ''}</div> : undefined },
    { bg: ['#B57BFF', '#0D0B2A'], kicker: 'Ты писал', big: `${r.wordsN}`, sub: `слов · ${r.J.length} записей в ежедневнике · ${r.msgs.length} сообщений себе`, extra: <div className="wrap-sub" style={{ marginTop: 14 }}>💡 Идей пришло: <b>{r.ideas}</b></div> },
    { bg: ['#F47521', '#140A0A'], kicker: 'Досуг', big: fmtMin(r.funMin), sub: r.funDone.length ? `Завершено: ${r.funDone.length} — ${r.funDone.slice(0, 3).map(t => t.name).join(', ')}` : 'игр, аниме и книг',
      extra: r.funTop ? <div className="wrap-sub" style={{ marginTop: 16 }}>Больше всего: <b>{r.funTop.name}</b> ({KIND[r.funTop.kind].label}){r.topVibe ? ` · главный вайб ${VIBES[r.topVibe].emoji} ${VIBES[r.topVibe].label}` : ''}</div> : undefined },
    { bg: [verdict[2], '#0A0D19'], kicker: 'Вердикт', big: verdict[0], sub: verdict[1] },
  ]
  const N = slides.length + 1
  useEffect(() => { setI(0) }, [period, off])
  useEffect(() => { if (!play || i >= N - 1) return; const t = setTimeout(() => setI(x => x + 1), 6500); return () => clearTimeout(t) }, [i, play, N])

  const sl = slides[i]
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Recap · как в Spotify Wrapped</div><div className="h1" style={{ marginTop: 6 }}>Итоги</div></div>
        <div className="row wrap">
          <button className="btn icon" onClick={() => setOff(off - 1)}><ChevronLeft size={16} /></button>
          <Seg value={period} onChange={v => { setPeriod(v); setOff(0) }} options={[['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год']]} />
          <button className="btn icon" disabled={off >= 0} onClick={() => setOff(off + 1)}><ChevronRight size={16} /></button>
        </div>
      </div>

      {sl ? (
        <div className="wrap-stage" style={{ background: `linear-gradient(160deg, ${sl.bg[1]}, #05060C)`, color: '#fff', cursor: 'pointer' }} onClick={() => setI(x => Math.min(N - 1, x + 1))}>
          <div className="glow" style={{ background: `radial-gradient(40% 50% at 30% 30%, ${sl.bg[0]}cc, transparent 70%), radial-gradient(35% 45% at 75% 70%, ${sl.bg[0]}77, transparent 70%)` }} />
          <div className="wrap-dots">{Array.from({ length: N }, (_, k) => <i key={k} className={k === i && play ? 'run' : ''}><b style={{ width: k < i ? '100%' : k === i ? (play ? undefined : '50%') : '0' }} /></i>)}</div>
          <div key={i + period + off} style={{ maxWidth: 820 }}>
            <div className="wrap-kicker">{sl.kicker}</div>
            <div className="wrap-big" style={{ margin: '14px 0 18px', fontSize: sl.big.length > 10 ? 'clamp(40px,7vw,84px)' : undefined }}>{sl.big}</div>
            <div className="wrap-sub">{sl.sub}</div>
            {sl.extra}
          </div>
          <div className="row" style={{ position: 'absolute', bottom: 16, right: 18, gap: 6 }} onClick={e => e.stopPropagation()}>
            <button className="btn sm" style={{ background: 'rgba(0,0,0,.35)', borderColor: 'rgba(255,255,255,.2)', color: '#fff' }} onClick={() => setI(Math.max(0, i - 1))}><ChevronLeft size={14} /></button>
            <button className="btn sm" style={{ background: 'rgba(0,0,0,.35)', borderColor: 'rgba(255,255,255,.2)', color: '#fff' }} onClick={() => setPlay(!play)}>{play ? <Pause size={14} /> : <Play size={14} />}</button>
            <button className="btn sm" style={{ background: 'rgba(0,0,0,.35)', borderColor: 'rgba(255,255,255,.2)', color: '#fff' }} onClick={() => setI(N - 1)}><Grid3x3 size={14} />Сводка</button>
          </div>
        </div>
      ) : (
        <div className="panel gothic" style={{ padding: 26 }}>
          <div className="row between wrap"><div><div className="eyebrow">Сводка</div><div className="h1" style={{ fontSize: 24, marginTop: 4 }}>{label}</div></div><button className="btn" onClick={() => setI(0)}><Play size={14} />Смотреть заново</button></div>
          <div className="grid g4" style={{ marginTop: 20 }}>
            {[['Работа', fmtHours(r.ms), A], ['Сессий', r.sess.length, A], ['Активных дней', `${r.activeDays}/${r.days}`, A], ['Задач закрыто', r.tasks.length, '#5FD3A3'], ['Настроение', r.avgMood ?? '—', '#FFB347'], ['Записей', r.J.length, '#B57BFF'], ['Слов', r.wordsN, '#B57BFF'], ['Идей', r.ideas, '#FFD166'], ['Перерывы', fmtHours(r.brk), '#4FA8FF'], ['Досуг', fmtMin(r.funMin), '#F47521'], ['Завершено тайтлов', r.funDone.length, '#F47521'], ['Воспоминаний', r.mem.length, '#9B7BFF']].map(([l, v, c]) => (
              <div key={l as string} style={{ padding: 16, borderRadius: 14, background: `linear-gradient(135deg, ${c}22, transparent)`, border: `1px solid ${c}33` }}>
                <div className="eyebrow">{l}</div><div className="stat-num" style={{ marginTop: 8, fontSize: 28 }}>{v}</div>
              </div>
            ))}
          </div>
          <div className="panel" style={{ marginTop: 18, borderColor: (verdict[2] as string) + '66', background: `linear-gradient(90deg, ${verdict[2]}1f, transparent)` }}>
            <div className="h3" style={{ fontSize: 18 }}>{verdict[0]}</div><div className="mute" style={{ marginTop: 4 }}>{verdict[1]}</div>
          </div>
        </div>
      )}
    </>
  )
}
