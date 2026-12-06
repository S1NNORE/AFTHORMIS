import { useState } from 'react'
import { activeMode, fitsMode } from '../modes'
import { Plus, Search, Flame } from 'lucide-react'
import { useStore, pickData } from '../store'
import { TaskRow, Seg, Empty } from '../components/ui'
import { TASK_CATEGORIES, type TaskStatus, type TaskCategory } from '../types'
import { statusLabel, taskHeat, heatRank, guessCategory, guessDue, guessPriority, cleanTitle } from '../util'
import { hotTasks } from '../derived'

const COLS: TaskStatus[] = ['backlog', 'todo', 'doing', 'review', 'done']
const COL_COLOR: Record<TaskStatus, string> = { backlog: '#646A88', todo: '#4FA8FF', doing: '#D4AF37', review: '#9B7BFF', done: '#5FD3A3' }

export default function Board() {
  const s = useStore()
  const [view, setView] = useState<'kanban' | 'list' | 'hot'>((s.params.view as any) || 'kanban')
  const [pid, setPid] = useState<string>(s.params.project || 'all')
  const [cat, setCat] = useState<'all' | TaskCategory>('all')
  const [q, setQ] = useState('')
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<TaskStatus | null>(null)
  const [adding, setAdding] = useState<TaskStatus | null>(null)
  const [newT, setNewT] = useState('')

  const mode = activeMode(s.settings)
  const [useMode, setUseMode] = useState(true)
  const list = s.tasks.filter(t => (!useMode || pid !== 'all' || cat !== 'all' || fitsMode(mode, t)) && (pid === 'all' || t.projectId === pid) && (cat === 'all' || t.category === cat) && (!q || t.title.toLowerCase().includes(q.toLowerCase())))
  const sortT = (a: any, b: any) => heatRank[taskHeat(b)] - heatRank[taskHeat(a)] || ({ critical: 0, high: 1, mid: 2, low: 3 } as any)[a.priority] - ({ critical: 0, high: 1, mid: 2, low: 3 } as any)[b.priority]

  const add = (status: TaskStatus) => {
    if (!newT.trim()) { setAdding(null); return }
    const projectId = pid !== 'all' ? pid : s.settings.activeProjectId || s.projects[0].id
    s.addTask({ projectId, status, title: cleanTitle(newT), category: cat !== 'all' ? cat : guessCategory(newT) || 'Gameplay', due: guessDue(newT), priority: guessPriority(newT) })
    setNewT('')
  }

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Development board</div><div className="h1" style={{ marginTop: 6 }}>Задачи</div></div>
        <Seg value={view} onChange={setView} options={[['kanban', 'Канбан'], ['list', 'По разделам'], ['hot', <span className="row" style={{ gap: 5 }}><Flame size={13} />Горит</span>]]} />
      </div>
      <div className="row wrap" style={{ marginBottom: 16 }}>
        <div className="search" style={{ maxWidth: 280, cursor: 'auto' }}><Search size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Фильтр…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="select" style={{ width: 'auto' }} value={pid} onChange={e => setPid(e.target.value)}><option value="all">Все проекты</option>{s.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select className="select" style={{ width: 'auto' }} value={cat} onChange={e => setCat(e.target.value as any)}><option value="all">Все разделы</option>{TASK_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
        {mode && <span className={`pick${useMode ? ' on' : ''}`} style={useMode ? { borderColor: mode.color + '99', color: mode.color } : undefined} title="Показывать только то, что относится к режиму" onClick={() => setUseMode(!useMode)}>Режим «{mode.name}»</span>}
        <span className="mute2" style={{ fontSize: 12 }}>{list.filter(t => t.status !== 'done').length} открыто</span>
      </div>

      {view === 'kanban' && (
        <div className="kanban">
          {COLS.map(c => {
            const ct = list.filter(t => t.status === c).sort(sortT)
            return (
              <div key={c} className={`kcol${over === c ? ' drop' : ''}`}
                onDragOver={e => { e.preventDefault(); setOver(c) }} onDragLeave={() => setOver(null)}
                onDrop={() => { if (drag) s.setStatus(drag, c); setDrag(null); setOver(null) }}>
                <div className="kcol-head">
                  <span className="row" style={{ gap: 8, fontWeight: 800, fontSize: 12.5, letterSpacing: '.06em', textTransform: 'uppercase' }}><i style={{ width: 8, height: 8, transform: 'rotate(45deg)', background: COL_COLOR[c] }} />{statusLabel[c]}</span>
                  <span className="mono mute2" style={{ fontSize: 12 }}>{ct.length}</span>
                </div>
                {ct.slice(0, c === 'done' ? 30 : 400).map(t => (
                  <div key={t.id} draggable onDragStart={() => setDrag(t.id)} onDragEnd={() => setDrag(null)} style={{ opacity: drag === t.id ? .4 : 1 }}>
                    <TaskRow t={t} showProject={pid === 'all'} />
                  </div>
                ))}
                {adding === c ? (
                  <input className="input" autoFocus placeholder="Название… (Enter)" value={newT} onChange={e => setNewT(e.target.value)} onBlur={() => add(c)} onKeyDown={e => { if (e.key === 'Enter') add(c); if (e.key === 'Escape') setAdding(null) }} />
                ) : (
                  <button className="btn ghost sm" style={{ justifyContent: 'flex-start' }} onClick={() => setAdding(c)}><Plus size={13} />Добавить</button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {view === 'list' && (
        <div className="grid g2">
          {TASK_CATEGORIES.filter(c => list.some(t => t.category === c && t.status !== 'done')).map(c => {
            const ct = list.filter(t => t.category === c && t.status !== 'done').sort(sortT)
            const dn = list.filter(t => t.category === c && t.status === 'done').length
            return (
              <div key={c} className="panel">
                <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>{c}</div><span className="mute2" style={{ fontSize: 12 }}>{ct.length} открыто · {dn} готово</span></div>
                <div className="col" style={{ gap: 7 }}>{ct.map(t => <TaskRow key={t.id} t={t} />)}</div>
              </div>
            )
          })}
        </div>
      )}

      {view === 'hot' && (() => {
        const hot = hotTasks(pickData(s)).filter(x => list.includes(x.t))
        return hot.length ? (
          <div className="col" style={{ gap: 18 }}>
            {(['overdue', 'fire', 'hot', 'warm'] as const).map(h => {
              const hl = hot.filter(x => x.h === h)
              if (!hl.length) return null
              return <div key={h}><div className="eyebrow" style={{ marginBottom: 8, color: h === 'overdue' ? '#FF3D6E' : h === 'fire' ? '#FF6A3D' : undefined }}>{{ overdue: 'Просрочено', fire: 'Сгорит сегодня', hot: 'Горячо — 3 дня', warm: 'На этой неделе' }[h]}</div><div className="col" style={{ gap: 8 }}>{hl.map(x => <TaskRow key={x.t.id} t={x.t} />)}</div></div>
            })}
          </div>
        ) : <Empty icon="Coffee" title="Ничего не горит" text="Поставь сроки задачам — и хаб будет предупреждать заранее." />
      })()}
    </>
  )
}
