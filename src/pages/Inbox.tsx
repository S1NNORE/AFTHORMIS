import { useState } from 'react'
import { Check, Trash2, ArrowRight, Wand2, Zap } from 'lucide-react'
import { useStore } from '../store'
import { Empty, ProjBadge, Seg } from '../components/ui'
import { TASK_CATEGORIES } from '../types'
import { ago, cleanTitle, guessCategory, guessDue, guessPriority, guessProject, guessEntity } from '../util'

export default function InboxPage() {
  const s = useStore()
  const [show, setShow] = useState<'open' | 'all'>('open')
  const list = s.notes.filter(n => show === 'all' || !n.processed)
  const toTask = (id: string) => {
    const n = s.notes.find(x => x.id === id)!
    const pid = n.projectId || guessProject(n.text, s.projects, s.entities)?.id || s.settings.activeProjectId!
    const t = s.addTask({ projectId: pid, title: cleanTitle(n.text.split('\n')[0]).slice(0, 160), description: n.text.split('\n').slice(1).join('\n'), category: n.category || guessCategory(n.text) || 'Gameplay', priority: guessPriority(n.text), due: guessDue(n.text), entityId: guessEntity(n.text, s.entities, pid)?.id })
    s.updateNote(id, { processed: true, convertedTaskId: t.id })
  }
  const autoAll = () => { list.filter(n => !n.processed).forEach(n => toTask(n.id)); s.toast({ title: 'Всё разобрано', icon: 'Wand2' }) }
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Быстрые заметки</div><div className="h1" style={{ marginTop: 6 }}>Входящие</div></div>
        <div className="row"><Seg value={show} onChange={setShow} options={[['open', 'Неразобранные'], ['all', 'Все']]} />
          <button className="btn" disabled={!s.notes.some(n => !n.processed)} onClick={autoAll}><Wand2 size={14} />Разобрать всё в задачи</button>
          <button className="btn gold" onClick={() => s.setUI({ quickOpen: true })}><Zap size={14} />Записать</button></div>
      </div>
      <div className="col" style={{ gap: 10 }}>
        {list.map(n => {
          const p = s.projects.find(x => x.id === n.projectId)
          return (
            <div key={n.id} className="panel" style={{ padding: 14, opacity: n.processed ? .55 : 1 }}>
              <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
                <div className="grow">
                  <div style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{n.text}</div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                    <span className="tag">{{ task: 'задача', idea: 'идея', note: 'заметка', journal: 'журнал' }[n.kind]}</span>
                    <select className="select" style={{ width: 'auto', padding: '2px 26px 2px 8px', fontSize: 12 }} value={n.projectId || ''} onChange={e => s.updateNote(n.id, { projectId: e.target.value })}>{s.projects.map(x => <option key={x.id} value={x.id}>{x.short}</option>)}</select>
                    <select className="select" style={{ width: 'auto', padding: '2px 26px 2px 8px', fontSize: 12 }} value={n.category || ''} onChange={e => s.updateNote(n.id, { category: e.target.value as any })}><option value="">раздел…</option>{TASK_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
                    <ProjBadge p={p} />
                    <span className="mute2" style={{ fontSize: 11.5 }}>{ago(n.createdAt)}</span>
                    {n.convertedTaskId && <button className="btn ghost sm" onClick={() => s.go('task', { id: n.convertedTaskId! })}>к задаче<ArrowRight size={12} /></button>}
                  </div>
                </div>
                {!n.processed && <>
                  <button className="btn sm gold" onClick={() => toTask(n.id)}><ArrowRight size={13} />В задачу</button>
                  <button className="btn sm" title="Оставить как есть, отметить разобранным" onClick={() => s.updateNote(n.id, { processed: true })}><Check size={13} /></button>
                </>}
                <button className="btn ghost icon sm" onClick={() => s.deleteNote(n.id)}><Trash2 size={13} /></button>
              </div>
            </div>
          )
        })}
        {!list.length && <Empty icon="Inbox" title="Пусто — Inbox Zero" text="Нажми Q в любом месте, чтобы быстро записать мысль. Хаб сам поймёт проект и раздел." />}
      </div>
    </>
  )
}
