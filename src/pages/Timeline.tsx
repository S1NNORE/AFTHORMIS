import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useStore, pickData } from '../store'
import { timeline, TL_META, type TLType } from '../insights'
import { Icon } from '../components/icons'
import { Empty, Thumb } from '../components/ui'
import { monthName, fmtTime, pad } from '../util'

export default function Timeline() {
  const s = useStore()
  const all = useMemo(() => timeline(pickData(s)), [s.tasks, s.entities, s.titles, s.learning, s.practice, s.results, s.workouts, s.prs, s.notes, s.journal, s.memories, s.media, s.achievements, s.projects, s.skills])
  const [off, setOff] = useState<Set<TLType>>(new Set(['media']))
  const [onlyBig, setOnlyBig] = useState(false)
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(250)
  const list = all.filter(e => !off.has(e.type) && (!onlyBig || e.big) && (!q || (e.title + ' ' + (e.sub || '')).toLowerCase().includes(q.toLowerCase())))
  const counts = all.reduce((a, e) => { a[e.type] = (a[e.type] || 0) + 1; return a }, {} as Record<string, number>)
  const first = all[all.length - 1]?.at
  const years = first ? Math.max(1, new Date().getFullYear() - new Date(first).getFullYear() + 1) : 0

  let lastY = -1, lastM = -1
  const rows: JSX.Element[] = []
  for (const e of list.slice(0, limit)) {
    const d = new Date(e.at), y = d.getFullYear(), m = d.getMonth()
    if (y !== lastY) { rows.push(<div key={'y' + y} className="tl-year">{y}</div>); lastY = y; lastM = -1 }
    if (m !== lastM) { rows.push(<div key={`m${y}-${m}`} className="tl-month">{monthName(m)}</div>); lastM = m }
    const meta = TL_META[e.type]
    rows.push(
      <div key={e.id} className={`tl-item${e.big ? ' big' : ''}`} onClick={() => e.route && s.go(e.route[0], e.route[1])}>
        <span className="tl-dot" style={{ color: meta.color }} />
        <div className="tl-day">{pad(d.getDate())}.{pad(m + 1)}<br />{e.type !== 'fun' && e.type !== 'memory' && e.type !== 'mind' ? fmtTime(e.at) : ''}</div>
        <Icon name={meta.icon} size={15} color={meta.color} style={{ marginTop: 3, flex: 'none' }} />
        <div className="grow" style={{ minWidth: 0 }}>
          <div style={{ fontWeight: e.big ? 800 : 600, fontSize: e.big ? 15 : 13.5, lineHeight: 1.35 }}>{e.title}</div>
          {e.sub && <div className="mute2" style={{ fontSize: 12, marginTop: 2 }}>{e.sub}</div>}
        </div>
        {e.media && <Thumb id={e.media} style={{ width: 64, height: 44, borderRadius: 8, objectFit: 'cover', flex: 'none' }} />}
      </div>
    )
  }

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Всё, что происходило, — по порядку</div><div className="h1" style={{ marginTop: 6 }}>Хроника</div></div>
        <div className="mute" style={{ fontSize: 13 }}>{all.length} событий{years > 1 ? ` · ${years} года` : ''}</div>
      </div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
        {(Object.keys(TL_META) as TLType[]).filter(t => counts[t]).map(t => (
          <span key={t} className={`pick${!off.has(t) ? ' on' : ''}`} style={!off.has(t) ? { borderColor: TL_META[t].color + '88' } : undefined}
            onClick={() => { const n = new Set(off); n.has(t) ? n.delete(t) : n.add(t); setOff(n) }}>
            <Icon name={TL_META[t].icon} size={12} color={TL_META[t].color} style={{ marginRight: 5, verticalAlign: -1 }} />{TL_META[t].label} · {counts[t]}
          </span>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 8, marginBottom: 6 }}>
        <div className="search" style={{ maxWidth: 320, cursor: 'auto' }}><Search size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Найти в хронике" value={q} onChange={e => setQ(e.target.value)} /></div>
        <span className={`pick${onlyBig ? ' on' : ''}`} onClick={() => setOnlyBig(!onlyBig)}>★ Только важное</span>
      </div>
      {list.length ? <div className="tl">{rows}</div> : <Empty icon="History" title="Хроника пока пустая" text="Закрывай задачи, пиши в дневник, отмечай тренировки и просмотренное — здесь соберётся история твоей жизни." />}
      {list.length > limit && <div style={{ textAlign: 'center', marginTop: 16 }}><button className="btn" onClick={() => setLimit(limit + 300)}>Показать ещё ({list.length - limit})</button></div>}
    </>
  )
}
