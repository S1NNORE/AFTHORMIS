import { useState } from 'react'
import { Clock, Flame, CheckCircle2, CalendarDays, TrendingUp } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Bar, Seg } from '../components/ui'
import { Icon } from '../components/icons'
import { projectMs, totalMs, streaks, weekSeries, lastPlayed, projectProgress } from '../derived'
import { fmtHours, dayKey, addDays, sessionsByDay, ago, parseDay } from '../util'
import { TASK_CATEGORIES } from '../types'

export default function Stats() {
  const s = useStore()
  const d = pickData(s)
  const [range, setRange] = useState<'7' | '30' | '365' | 'all'>('30')
  const days = range === 'all' ? undefined : +range
  const tot = totalMs(d, days)
  const st = streaks(d)
  const from = days ? Date.now() - days * 864e5 : 0
  const doneN = s.tasks.filter(t => t.doneAt && t.doneAt >= from && t.history.length > 1).length
  const map = sessionsByDay(s.sessions, 371)
  const max = Math.max(1, ...map.values())
  const start = addDays(new Date(), -370 - ((new Date().getDay() + 6) % 7) + 6)
  const cells = Array.from({ length: 371 }, (_, i) => addDays(start, i))
  const activeDayCount = [...map.keys()].filter(k => +parseDay(k) >= from).length
  const ranked = s.projects.map(p => ({ p, ms: projectMs(d, p.id, days) })).sort((a, b) => b.ms - a.ms)
  const maxP = Math.max(1, ...ranked.map(r => r.ms))
  const byWd = Array(7).fill(0), byHr = Array(24).fill(0)
  for (const x of s.sessions) if (x.start >= from) { byWd[(new Date(x.start).getDay() + 6) % 7] += x.activeMs; byHr[new Date(x.start).getHours()] += x.activeMs }
  const mWd = Math.max(1, ...byWd), mHr = Math.max(1, ...byHr)
  const series = weekSeries(d, days && days <= 30 ? days : 30)
  const mS = Math.max(1, ...series.map(x => x.ms))
  const moods = s.journal.filter(j => +parseDay(j.date) >= from).sort((a, b) => a.date.localeCompare(b.date))
  const lvl = (v: number) => (v <= 0 ? 0 : v < max * 0.25 ? 1 : v < max * 0.5 ? 2 : v < max * 0.75 ? 3 : 4)
  const C = ['rgba(255,255,255,.05)', '#4A3E17', '#7A6420', '#B8912A', '#F1D27A']

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Как в Steam, только про работу</div><div className="h1" style={{ marginTop: 6 }}>Статистика</div></div>
        <Seg value={range} onChange={setRange} options={[['7', '7 дней'], ['30', '30 дней'], ['365', 'Год'], ['all', 'Всё время']]} />
      </div>
      <div className="grid g4">
        {[['Наработано', fmtHours(tot), Clock, 'var(--gold)'], ['Задач закрыто', doneN, CheckCircle2, 'var(--ok)'], ['Дней с работой', activeDayCount, CalendarDays, 'var(--info)'], ['Серия', `${st.cur} / ${st.best}`, Flame, '#FF9F43']].map(([l, v, I, c]: any) => (
          <div key={l} className="panel">
            <div className="row" style={{ gap: 7, color: c }}><I size={15} /><span className="eyebrow">{l}</span></div>
            <div className="stat-num" style={{ marginTop: 10 }}>{v}</div>
            {l === 'Серия' && <div className="mute2" style={{ fontSize: 11.5, marginTop: 4 }}>текущая / рекорд</div>}
          </div>
        ))}
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Время в проектах</div></div>
        {ranked.map(({ p, ms }) => {
          const lp = lastPlayed(d, p.id)
          return (
            <div key={p.id} className="lib-row" style={{ gridTemplateColumns: '46px 1fr 140px' }} onClick={() => s.go('project', { id: p.id, tab: 'time' })}>
              <div className="lib-ico" style={{ background: p.color + '18', color: p.color }}><Icon name={p.icon} size={22} /></div>
              <div>
                <div className="row between"><b>{p.name}</b><span className="mute2 hide-m" style={{ fontSize: 11.5 }}>{lp ? `последний раз ${ago(lp)}` : 'ни разу'} · готовность {projectProgress(d, p)}%</span></div>
                <Bar v={(ms / maxP) * 100} color={p.color} style={{ marginTop: 7 }} />
              </div>
              <div style={{ textAlign: 'right' }}><div style={{ font: '700 20px var(--head)' }}>{fmtHours(ms)}</div><div className="mute2" style={{ fontSize: 11 }}>всего {fmtHours(projectMs(d, p.id))}</div></div>
            </div>
          )
        })}
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Год активности</div><div className="row mute2" style={{ gap: 4, fontSize: 11 }}>меньше {C.map(c => <i key={c} style={{ width: 11, height: 11, borderRadius: 3, background: c }} />)} больше</div></div>
        <div className="heatmap">{cells.map(c => { const k = dayKey(c); const v = map.get(k) || 0; return <i key={k} title={`${k}: ${fmtHours(v)}`} style={{ background: c > new Date() ? 'transparent' : C[lvl(v)] }} /> })}</div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="panel">
          <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>По дням</div><span className="mute2" style={{ fontSize: 12 }}>часы и закрытые задачи</span></div>
          <div className="bars">{series.map(x => <div key={x.key} className="b" title={`${x.key}: ${fmtHours(x.ms)} · ${x.done} задач`}><i style={{ height: `${(x.ms / mS) * 100}%` }} />{series.length <= 14 && <span className="mute2" style={{ fontSize: 10 }}>{x.key.slice(8)}</span>}</div>)}</div>
        </div>
        <div className="panel">
          <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Когда я работаю</div></div>
          <div className="bars" style={{ height: 90 }}>{byWd.map((v, i) => <div key={i} className="b"><i style={{ height: `${(v / mWd) * 100}%` }} /><span className="mute2" style={{ fontSize: 10 }}>{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i]}</span></div>)}</div>
          <div className="bars" style={{ height: 60, gap: 3, marginTop: 16 }}>{byHr.map((v, i) => <div key={i} className="b" title={`${i}:00 — ${fmtHours(v)}`}><i style={{ height: `${(v / mHr) * 100}%`, background: 'linear-gradient(180deg,#9B7BFF,#4B3A8A)' }} />{i % 6 === 0 && <span className="mute2" style={{ fontSize: 9 }}>{i}</span>}</div>)}</div>
        </div>
        <div className="panel">
          <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Разделы</div><span className="mute2" style={{ fontSize: 12 }}>закрыто / всего</span></div>
          {TASK_CATEGORIES.filter(c => s.tasks.some(t => t.category === c)).map(c => {
            const all = s.tasks.filter(t => t.category === c), dn = all.filter(t => t.status === 'done').length
            return <div key={c} className="row" style={{ gap: 10, marginBottom: 8 }}><span style={{ width: 118, fontSize: 12.5 }}>{c}</span><div className="grow"><Bar v={(dn / all.length) * 100} thin /></div><span className="mono mute2" style={{ fontSize: 11, width: 48, textAlign: 'right' }}>{dn}/{all.length}</span></div>
          })}
        </div>
        <div className="panel">
          <div className="panel-head"><div className="h2 row" style={{ fontSize: 13, gap: 7 }}><TrendingUp size={14} />Самоощущение</div><span className="mute2" style={{ fontSize: 12 }}>из журнала</span></div>
          {moods.length > 1 ? (
            <svg viewBox={`0 0 ${moods.length * 20} 100`} style={{ width: '100%', height: 140 }} preserveAspectRatio="none">
              <defs><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D4AF37" stopOpacity=".35" /><stop offset="1" stopColor="#D4AF37" stopOpacity="0" /></linearGradient></defs>
              <path d={`M0,100 ${moods.map((m, i) => `L${i * 20 + 10},${100 - m.mood}`).join(' ')} L${(moods.length - 1) * 20 + 10},100 Z`} fill="url(#mg)" />
              <path d={moods.map((m, i) => `${i ? 'L' : 'M'}${i * 20 + 10},${100 - m.mood}`).join(' ')} fill="none" stroke="#D4AF37" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
          ) : <div className="mute2" style={{ fontSize: 13 }}>Нужно хотя бы две записи в журнале за период.</div>}
          {moods.length > 0 && <div className="row between mute2" style={{ fontSize: 11.5 }}><span>{moods[0].date}</span><span>среднее {Math.round(moods.reduce((a, m) => a + m.mood, 0) / moods.length)}</span><span>{moods[moods.length - 1].date}</span></div>}
        </div>
      </div>
    </>
  )
}
