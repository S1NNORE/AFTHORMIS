import { useState } from 'react'
import { Plus, Pencil, Play, Star, Target, ChevronRight, ArrowLeft } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Bar, Ring, TaskRow, Seg, Empty, Thumb } from '../components/ui'
import { Icon } from '../components/icons'
import { projectProgress, milestoneProgress, projectMs, entityProgress } from '../derived'
import { fmtHours, fmtDate, dayKey, sessionsByDay } from '../util'
import { ProjectForm } from './Projects'
import { Showcase } from './Dashboard'
import { ImagePick } from '../components/ImagePick'
import { useBlobUrl } from '../components/ui'
import { EntityForm } from './EntityPage'
import { TASK_CATEGORIES } from '../types'

export default function ProjectPage() {
  const s = useStore()
  const d = pickData(s)
  const p = s.projects.find(x => x.id === s.params.id)
  const [tab, setTab] = useState(s.params.tab || 'overview')
  const [edit, setEdit] = useState(false)
  const [addEnt, setAddEnt] = useState(false)
  const [newTask, setNewTask] = useState('')
  if (!p) return <Empty title="Проект не найден" />
  const tasks = s.tasks.filter(t => t.projectId === p.id)
  const ents = s.entities.filter(e => e.projectId === p.id)
  const chars = ents.filter(e => e.kind === 'character')
  const systems = ents.filter(e => e.kind !== 'character')
  const media = s.media.filter(m => m.projectId === p.id)
  const journal = s.journal.filter(j => j.linkedProjectIds.includes(p.id)).sort((a, b) => b.date.localeCompare(a.date))
  const groups = [...new Set(chars.map(c => c.group || 'Без группы'))]
  const sessions = s.sessions.filter(x => x.projectId === p.id).sort((a, b) => b.start - a.start)
  const byDay = sessionsByDay(sessions, 30)
  const banner = useBlobUrl(p.banner)

  const quickAdd = () => {
    if (!newTask.trim()) return
    s.addTask({ projectId: p.id, title: newTask.trim() })
    setNewTask('')
  }

  return (
    <>
      <button className="btn ghost sm" onClick={() => s.go('projects')} style={{ marginBottom: 10 }}><ArrowLeft size={14} />Библиотека</button>
      <div className="panel gothic" style={{ padding: 0, overflow: 'hidden', borderColor: p.color + '44' }}>
        <div style={{ padding: 24, position: 'relative', background: banner ? `linear-gradient(90deg, var(--bg) 20%, color-mix(in srgb, var(--bg) 35%, transparent)), url(${banner}) center/cover` : `radial-gradient(800px 260px at 0% 0%, ${p.color}22, transparent 70%)` }}>
          <div className="row" style={{ position: 'absolute', bottom: 12, right: 14, gap: 6 }}>
            <ImagePick small value={p.cover} onChange={id => s.updateProject(p.id, { cover: id })}>Обложка</ImagePick>
            <ImagePick small value={p.banner} onChange={id => s.updateProject(p.id, { banner: id })}>Фон</ImagePick>
          </div>
          <div className="row wrap between" style={{ gap: 20 }}>
            <div className="row" style={{ gap: 18 }}>
              <Ring v={projectProgress(d, p)} size={110} stroke={9} color={p.color}><div className="stat-num" style={{ fontSize: 28 }}>{projectProgress(d, p)}<small>%</small></div></Ring>
              <div>
                <div className="row" style={{ gap: 10 }}><Icon name={p.icon} size={22} color={p.color} /><span className="h1" style={{ color: p.color }}>{p.short}</span></div>
                <div style={{ fontWeight: 700, fontSize: 17, marginTop: 4 }}>{p.name}</div>
                <div className="mute" style={{ maxWidth: 560, marginTop: 4, fontSize: 13 }}>{p.description}</div>
              </div>
            </div>
            <div className="row wrap">
              <div style={{ textAlign: 'right', marginRight: 10 }}><div className="stat-num" style={{ fontSize: 24 }}>{fmtHours(projectMs(d, p.id))}</div><div className="mute2" style={{ fontSize: 11 }}>в проекте · {sessions.length} сессий</div></div>
              <button className="btn gold" onClick={() => { s.startFocus(p.id); s.go('focus') }}><Play size={14} />Работать</button>
              <button className="btn icon" onClick={() => setEdit(true)}><Pencil size={15} /></button>
            </div>
          </div>
          {p.objective && <div className="row" style={{ gap: 10, marginTop: 18, padding: '10px 14px', borderRadius: 10, background: 'rgba(0,0,0,.2)', border: '1px solid var(--line)' }}><Target size={16} color={p.color} /><b>{p.objective}</b><span className="mute hide-m" style={{ fontSize: 13 }}>{p.objectiveNote}</span></div>}
        </div>
      </div>

      <div style={{ margin: '18px 0' }}>
        <Seg value={tab} onChange={setTab} options={[['overview', 'Обзор'], ...(chars.length || p.kind === 'game' ? [['roster', `Ростер ${chars.length || ''}`]] : []), ['systems', `Системы ${systems.length || ''}`], ['tasks', `Задачи ${tasks.filter(t => t.status !== 'done').length}`], ['media', `Медиа ${media.length || ''}`], ['journal', `История ${journal.length || ''}`], ['time', 'Время']] as any} />
      </div>

      {tab === 'overview' && (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)' }}>
          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Дорожная карта</div></div>
            <div className="col" style={{ gap: 16 }}>
              {p.milestones.map(m => {
                const v = milestoneProgress(d, p, m.id)
                const mt = tasks.filter(t => t.milestoneId === m.id)
                return (
                  <div key={m.id}>
                    <div className="row between" style={{ marginBottom: 6 }}>
                      <b>{m.title}</b>
                      <span className="mute2" style={{ fontSize: 12 }}>{mt.filter(t => t.status === 'done').length}/{mt.length} · <span className="mono" style={{ color: p.color }}>{v}%</span></span>
                    </div>
                    <Bar v={v} color={p.color} />
                    <div className="col" style={{ gap: 4, marginTop: 8 }}>
                      {mt.filter(t => t.status !== 'done').slice(0, 3).map(t => <div key={t.id} className="row mute" style={{ fontSize: 12.5, gap: 6, cursor: 'pointer' }} onClick={() => s.go('task', { id: t.id })}><ChevronRight size={12} />{t.title}</div>)}
                    </div>
                  </div>
                )
              })}
              {!p.milestones.length && <Empty title="Нет этапов" action={<button className="btn" onClick={() => setEdit(true)}>Добавить этапы</button>} />}
            </div>
          </div>
          <div className="col" style={{ gap: 16 }}>
            <Showcase projectId={p.id} />
            <div className="panel">
              <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>По разделам</div></div>
              {TASK_CATEGORIES.filter(c => tasks.some(t => t.category === c)).map(c => {
                const ct = tasks.filter(t => t.category === c)
                const v = Math.round((ct.filter(t => t.status === 'done').length / ct.length) * 100)
                return <div key={c} className="row" style={{ gap: 10, marginBottom: 9 }}><span style={{ width: 120, fontSize: 12.5 }}>{c}</span><div className="grow"><Bar v={v} thin color={p.color} /></div><span className="mono mute2" style={{ fontSize: 11, width: 46, textAlign: 'right' }}>{ct.filter(t => t.status === 'done').length}/{ct.length}</span></div>
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'roster' && (
        <>
          <div className="row between" style={{ marginBottom: 14 }}>
            <div className="mute">Готово полностью: <b className="gold">{chars.filter(c => entityProgress(c) === 100).length}</b> из {chars.length} · средняя готовность {chars.length ? Math.round(chars.reduce((a, c) => a + entityProgress(c), 0) / chars.length) : 0}%</div>
            <button className="btn gold sm" onClick={() => setAddEnt(true)}><Plus size={14} />Персонаж</button>
          </div>
          {groups.map(g => (
            <div key={g} style={{ marginBottom: 20 }}>
              <div className="eyebrow" style={{ marginBottom: 10 }}>{g}</div>
              <div className="roster">
                {chars.filter(c => (c.group || 'Без группы') === g).map(c => {
                  const v = entityProgress(c)
                  const img = c.cover ? { id: c.cover } : s.media.find(m => m.entityId === c.id && m.type === 'image' && !m.hidden)
                  return (
                    <div key={c.id} className={`hero${v === 100 ? ' complete' : ''}`} onClick={() => s.go('entity', { id: c.id })}>
                      {c.starred && <Star size={13} className="star" fill="currentColor" />}
                      <div className="hero-ring">
                        <Ring v={v} size={64} stroke={5} color={v === 100 ? 'var(--gold)' : p.color}>{img ? <div style={{ width: 50, height: 50, borderRadius: '50%', overflow: 'hidden' }}><Thumb id={img.id} style={{ width: 50, height: 50, objectFit: 'cover' }} /></div> : <span className="letter" style={{ position: 'static' }}>{c.name[0]}</span>}</Ring>
                      </div>
                      <div style={{ textAlign: 'center', fontWeight: 700 }}>{c.name}</div>
                      <div style={{ textAlign: 'center' }} className="mono mute2">{v}%</div>
                      <div className="row" style={{ gap: 3, marginTop: 10, justifyContent: 'center' }}>
                        {c.checklist.map(it => <i key={it.id} title={it.text} style={{ width: 12, height: 4, borderRadius: 2, background: it.done ? p.color : 'rgba(255,255,255,.1)' }} />)}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
          {!chars.length && <Empty icon="Users" title="Ростер пуст" action={<button className="btn gold" onClick={() => setAddEnt(true)}>Добавить персонажа</button>} />}
        </>
      )}

      {tab === 'systems' && (
        <>
          <div className="row between" style={{ marginBottom: 14 }}><span className="mute">Механики, режимы, локации — всё с историей разработки</span><button className="btn gold sm" onClick={() => setAddEnt(true)}><Plus size={14} />Система</button></div>
          <div className="grid g3">
            {systems.map(e => (
              <div key={e.id} className="panel" style={{ cursor: 'pointer' }} onClick={() => s.go('entity', { id: e.id })}>
                <div className="row between"><b>{e.name}</b><span className="mono" style={{ color: p.color }}>{entityProgress(e)}%</span></div>
                <Bar v={entityProgress(e)} thin color={p.color} style={{ margin: '10px 0' }} />
                {e.checklist.slice(0, 5).map(c => <div key={c.id} className={c.done ? 'mute2' : ''} style={{ fontSize: 12.5, textDecoration: c.done ? 'line-through' : '' }}>{c.done ? '✓' : '·'} {c.text}</div>)}
              </div>
            ))}
          </div>
          {!systems.length && <Empty icon="Cpu" title="Систем пока нет" />}
        </>
      )}

      {tab === 'tasks' && (
        <div className="panel">
          <div className="row" style={{ marginBottom: 14 }}>
            <input className="input" placeholder="Новая задача — Enter" value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => e.key === 'Enter' && quickAdd()} />
            <button className="btn gold" onClick={quickAdd}><Plus size={15} /></button>
          </div>
          {(['doing', 'review', 'todo', 'backlog', 'done'] as const).map(st => {
            const list = tasks.filter(t => t.status === st)
            if (!list.length) return null
            return (
              <div key={st} style={{ marginBottom: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>{{ doing: 'В процессе', review: 'Проверка', todo: 'К работе', backlog: 'Бэклог', done: 'Готово' }[st]} · {list.length}</div>
                <div className="col" style={{ gap: 7 }}>{list.slice(0, st === 'done' ? 12 : 200).map(t => <TaskRow key={t.id} t={t} showProject={false} />)}</div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'media' && (
        media.length ? <div className="masonry">{media.map(m => <div key={m.id} className="mcard" onClick={() => s.go('gallery', { open: m.id })}><Thumb id={m.id} /><div className="cap"><b>{m.caption || m.name}</b><div className="mute2">{fmtDate(m.takenAt)}</div></div></div>)}</div>
          : <Empty icon="Camera" title="Нет медиа" action={<button className="btn gold" onClick={() => s.go('gallery')}>Загрузить в галерею</button>} />
      )}

      {tab === 'journal' && (
        <div className="col" style={{ gap: 10 }}>
          {journal.map(j => (
            <div key={j.id} className="panel" style={{ cursor: 'pointer' }} onClick={() => s.go('journal', { date: j.date })}>
              <div className="row between"><b>{fmtDate(j.date)}</b><span className="mute2">{j.wordOfDay}</span></div>
              <div className="mute" style={{ whiteSpace: 'pre-wrap', marginTop: 6, fontSize: 13 }}>{j.done || j.ideas}</div>
            </div>
          ))}
          {!journal.length && <Empty icon="NotebookPen" title="Записей пока нет" />}
        </div>
      )}

      {tab === 'time' && (
        <div className="grid g2">
          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>30 дней</div></div>
            <div className="bars">
              {Array.from({ length: 30 }, (_, i) => { const k = dayKey(Date.now() - (29 - i) * 864e5); return k }).map((k, i, arr) => {
                const mx = Math.max(1, ...arr.map(x => byDay.get(x) || 0))
                return <div key={k} className="b" title={`${k}: ${fmtHours(byDay.get(k) || 0)}`}><i style={{ height: `${((byDay.get(k) || 0) / mx) * 100}%`, background: `linear-gradient(180deg, ${p.color}, ${p.color}55)` }} /></div>
              })}
            </div>
          </div>
          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Сессии</div></div>
            {sessions.slice(0, 12).map(x => <div key={x.id} className="row between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}><span>{fmtDate(x.start)} {x.manual && <span className="tag">вручную</span>}</span><span className="mute">{x.note}</span><b>{fmtHours(x.activeMs)}</b></div>)}
            {!sessions.length && <Empty icon="Timer" title="Сессий ещё не было" />}
          </div>
        </div>
      )}

      {edit && <ProjectForm initial={p} onClose={() => setEdit(false)} />}
      {addEnt && <EntityForm projectId={p.id} kind={tab === 'systems' ? 'system' : 'character'} onClose={() => setAddEnt(false)} />}
    </>
  )
}
