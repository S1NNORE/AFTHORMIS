import { useState } from 'react'
import { ArrowLeft, Trash2, Plus, X, Link2, Play, ImagePlus, History } from 'lucide-react'
import { useStore } from '../store'
import { Chk, HeatBadge, Empty, Thumb, Modal, Seg, TaskRow, PRIO_COLOR } from '../components/ui'
import { TASK_CATEGORIES, type Priority, type TaskStatus } from '../types'
import { statusLabel, priorityLabel, uid, fmtDate, fmtTime } from '../util'
import { uploadFiles } from './Gallery'
import { ImagePick } from '../components/ImagePick'
import { useBlobUrl } from '../components/ui'

export default function TaskPage() {
  const s = useStore()
  const t = s.tasks.find(x => x.id === s.params.id)
  const [item, setItem] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)
  const [lq, setLq] = useState('')
  if (!t) return <Empty title="Задача не найдена" action={<button className="btn" onClick={() => s.go('board')}>К задачам</button>} />
  const p = s.projects.find(x => x.id === t.projectId)!
  const up = (patch: Partial<typeof t>, why?: string) => s.updateTask(t.id, patch, why)
  const linked = s.tasks.filter(x => t.links.includes(x.id))
  const ents = s.entities.filter(e => e.projectId === t.projectId)

  const addItem = () => { if (!item.trim()) return; up({ checklist: [...t.checklist, { id: uid(), text: item.trim(), done: false }] }); setItem('') }

  return (
    <>
      <button className="btn ghost sm" onClick={() => history.length > 1 ? s.go('board') : s.go('board')} style={{ marginBottom: 10 }}><ArrowLeft size={14} />Задачи</button>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(280px,1fr)' }}>
        <div className="col" style={{ gap: 16 }}>
          <TaskCover id={t.cover} onChange={id => up({ cover: id })} />
          <div className="panel gothic" style={{ padding: 22 }}>
            <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              <Chk on={t.status === 'done'} size={24} onClick={() => s.setStatus(t.id, t.status === 'done' ? 'todo' : 'done')} />
              <textarea className="h1" rows={1} value={t.title} onChange={e => up({ title: e.target.value })}
                style={{ background: 'none', border: 0, outline: 'none', width: '100%', resize: 'none', fontSize: 22, fieldSizing: 'content' } as any} />
            </div>
            <div className="row wrap" style={{ marginTop: 10, gap: 6 }}><HeatBadge t={t} /></div>
            <textarea className="textarea" style={{ marginTop: 14, minHeight: 120 }} placeholder="Описание, детали, ссылки на референсы…" value={t.description} onChange={e => up({ description: e.target.value })} />
          </div>

          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Подзадачи</div><span className="mono mute2">{t.checklist.filter(c => c.done).length}/{t.checklist.length}</span></div>
            {t.checklist.map(c => (
              <div key={c.id} className="row" style={{ gap: 10, padding: '6px 0' }}>
                <Chk on={c.done} onClick={() => up({ checklist: t.checklist.map(x => x.id === c.id ? { ...x, done: !x.done, doneAt: !x.done ? Date.now() : undefined } : x) })} />
                <span className="grow" style={{ textDecoration: c.done ? 'line-through' : '', color: c.done ? 'var(--mute2)' : '' }}>{c.text}</span>
                <button className="btn ghost icon sm" onClick={() => up({ checklist: t.checklist.filter(x => x.id !== c.id) })}><X size={12} /></button>
              </div>
            ))}
            <div className="row" style={{ marginTop: 8 }}><input className="input" placeholder="Подзадача — Enter" value={item} onChange={e => setItem(e.target.value)} onKeyDown={e => e.key === 'Enter' && addItem()} /><button className="btn" onClick={addItem}><Plus size={14} /></button></div>
          </div>

          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Скриншоты и видео</div>
              <label className="btn sm"><ImagePlus size={13} />Прикрепить<input type="file" accept="image/*,video/*" multiple hidden onChange={async e => { const ids = await uploadFiles(e.target.files!, { projectId: t.projectId, entityId: t.entityId, taskId: t.id, caption: t.title }); up({ mediaIds: [...t.mediaIds, ...ids] }, 'Прикреплено медиа') }} /></label>
            </div>
            {t.mediaIds.length ? <div className="masonry" style={{ columns: '3 160px' }}>{t.mediaIds.map(id => { const m = s.media.find(x => x.id === id); return m ? <div key={id} className="mcard" onClick={() => s.go('gallery', { open: id })}><Thumb id={id} /></div> : null })}</div> : <div className="mute2" style={{ fontSize: 13 }}>Прикрепи «до/после» — потом будет приятно сравнить.</div>}
          </div>

          <div className="panel">
            <div className="panel-head"><div className="h2 row" style={{ fontSize: 13, gap: 7 }}><Link2 size={14} />Связанные задачи</div><button className="btn sm" onClick={() => setLinkOpen(true)}><Plus size={13} />Связать</button></div>
            <div className="col" style={{ gap: 7 }}>
              {linked.map(l => <div key={l.id} className="row" style={{ gap: 6 }}><div className="grow"><TaskRow t={l} /></div><button className="btn ghost icon sm" onClick={() => s.mut(d => { d.tasks = d.tasks.map(x => x.id === t.id ? { ...x, links: x.links.filter(y => y !== l.id) } : x.id === l.id ? { ...x, links: x.links.filter(y => y !== t.id) } : x) })}><X size={12} /></button></div>)}
              {!linked.length && <div className="mute2" style={{ fontSize: 13 }}>Например: «Анимации Кайто» ↔ «VFX Удар клинком».</div>}
            </div>
          </div>
        </div>

        <div className="col" style={{ gap: 16 }}>
          <div className="panel col" style={{ gap: 12 }}>
            <button className="btn gold" onClick={() => { s.startFocus(t.projectId, t.id); if (t.status !== 'doing') s.setStatus(t.id, 'doing'); s.go('focus') }}><Play size={14} />Работать над этим</button>
            <label className="field"><span>Статус</span><select className="select" value={t.status} onChange={e => s.setStatus(t.id, e.target.value as TaskStatus)}>{Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="field"><span>Приоритет</span><Seg value={t.priority} onChange={v => up({ priority: v as Priority }, `Приоритет: ${priorityLabel[v as Priority]}`)} options={(['low', 'mid', 'high', 'critical'] as Priority[]).map(k => [k, <span style={{ color: t.priority === k ? PRIO_COLOR[k] : undefined }}>{priorityLabel[k]}</span>]) as any} /></label>
            <label className="field"><span>Срок</span><input type="date" className="input" value={t.due || ''} onChange={e => up({ due: e.target.value || undefined }, e.target.value ? `Срок: ${e.target.value}` : 'Срок снят')} /></label>
            <label className="field"><span>Проект</span><select className="select" value={t.projectId} onChange={e => up({ projectId: e.target.value, milestoneId: undefined, entityId: undefined }, 'Перенесена в другой проект')}>{s.projects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className="field"><span>Раздел</span><select className="select" value={t.category} onChange={e => up({ category: e.target.value as any })}>{TASK_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
            {p.milestones.length > 0 && <label className="field"><span>Этап</span><select className="select" value={t.milestoneId || ''} onChange={e => up({ milestoneId: e.target.value || undefined })}><option value="">—</option>{p.milestones.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label>}
            {ents.length > 0 && <label className="field"><span>Персонаж / система</span><select className="select" value={t.entityId || ''} onChange={e => up({ entityId: e.target.value || undefined })}><option value="">—</option>{ents.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
            <label className="field"><span>Оценка, часов</span><input type="number" min={0} step={0.5} className="input" value={t.estimateH ?? ''} onChange={e => up({ estimateH: e.target.value ? +e.target.value : undefined })} /></label>
          </div>
          <div className="panel">
            <div className="panel-head"><div className="h2 row" style={{ fontSize: 13, gap: 7 }}><History size={14} />История</div></div>
            {t.history.slice().reverse().map((h, i) => <div key={i} style={{ fontSize: 12.5, padding: '5px 0', borderBottom: '1px solid var(--line)' }}><span className="mute2">{fmtDate(h.at)} {fmtTime(h.at)}</span> · {h.text}</div>)}
          </div>
          <button className="btn danger" onClick={() => { if (confirm('Удалить задачу?')) { s.deleteTask(t.id); s.go('board') } }}><Trash2 size={14} />Удалить</button>
        </div>
      </div>

      {linkOpen && (
        <Modal title="Связать с задачей" onClose={() => setLinkOpen(false)}>
          <input className="input" autoFocus placeholder="Поиск…" value={lq} onChange={e => setLq(e.target.value)} />
          <div className="col" style={{ gap: 6, marginTop: 12, maxHeight: '50vh', overflowY: 'auto' }}>
            {s.tasks.filter(x => x.id !== t.id && !t.links.includes(x.id) && x.title.toLowerCase().includes(lq.toLowerCase())).slice(0, 40).map(x => (
              <div key={x.id} className="nav-item" onClick={() => { s.linkTasks(t.id, x.id); setLinkOpen(false) }}>{x.title}<span className="count">{s.projects.find(p => p.id === x.projectId)?.short}</span></div>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}

function TaskCover({ id, onChange }: { id?: string; onChange: (id?: string) => void }) {
  const u = useBlobUrl(id)
  if (!u) return <div className="row" style={{ justifyContent: 'flex-end', marginBottom: -6 }}><ImagePick small onChange={x => onChange(x)}>Обложка задачи</ImagePick></div>
  return (
    <div style={{ height: 180, borderRadius: 'var(--r)', background: `linear-gradient(0deg, var(--bg), transparent 70%), url(${u}) center/cover`, position: 'relative', border: '1px solid var(--line)' }}>
      <div style={{ position: 'absolute', top: 10, right: 10 }}><ImagePick small value={id} onChange={x => onChange(x)}>Сменить</ImagePick></div>
    </div>
  )
}
