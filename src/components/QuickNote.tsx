import { useMemo, useState, useEffect, useRef } from 'react'
import { Zap, CornerDownLeft, Inbox } from 'lucide-react'
import { useStore } from '../store'
import { TASK_CATEGORIES, type NoteKind, type Priority, type TaskCategory } from '../types'
import { guessCategory, guessDue, guessEntity, guessKind, guessPriority, guessProject, cleanTitle, dayKey, fmtDate, priorityLabel } from '../util'
import { Icon } from './icons'

const KINDS: [NoteKind, string][] = [['task', 'Задача'], ['idea', 'Идея'], ['note', 'Заметка'], ['journal', 'В журнал']]

export function QuickNote() {
  const s = useStore()
  const [text, setText] = useState('')
  const [ov, setOv] = useState<{ projectId?: string; category?: TaskCategory; kind?: NoteKind; priority?: Priority; due?: string | null }>({})
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { ref.current?.focus() }, [])

  const g = useMemo(() => {
    const proj = guessProject(text, s.projects, s.entities)
    return {
      projectId: proj?.id || s.settings.activeProjectId,
      auto: !!proj,
      category: guessCategory(text),
      kind: guessKind(text),
      priority: guessPriority(text),
      due: guessDue(text),
      entity: guessEntity(text, s.entities, proj?.id),
    }
  }, [text, s.projects, s.entities, s.settings.activeProjectId])

  const projectId = ov.projectId ?? g.projectId
  const category = ov.category ?? g.category ?? 'Gameplay'
  const kind = ov.kind ?? g.kind
  const priority = ov.priority ?? g.priority
  const due = ov.due === null ? undefined : ov.due ?? g.due
  const close = () => s.setUI({ quickOpen: false })

  const save = () => {
    const raw = text.trim()
    if (!raw) return
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean)
    if (kind === 'task') {
      const many = lines.length > 1 && lines.every(l => /^[-*•]|^\d+[.)]/.test(l) || l.length < 90)
      const items = many ? lines.map(l => l.replace(/^([-*•]|\d+[.)])\s*/, '')) : [raw]
      for (const it of items) {
        const t = s.addTask({ projectId: projectId!, title: cleanTitle(it.split('\n')[0]).slice(0, 160), description: many ? '' : raw.split('\n').slice(1).join('\n'), category: ov.category ?? guessCategory(it) ?? category, priority, due, entityId: guessEntity(it, s.entities, projectId)?.id })
        const n = s.addNote({ text: it, projectId, category: t.category, kind, convertedTaskId: t.id })
        s.updateNote(n.id, { processed: true })
      }
      s.toast({ title: items.length > 1 ? `Создано задач: ${items.length}` : 'Задача создана', text: `${s.projects.find(p => p.id === projectId)?.short} · ${category}`, icon: 'CheckCircle2' })
    } else if (kind === 'journal') {
      const k = dayKey()
      const j = s.journal.find(x => x.date === k)
      s.upsertJournal({ ...(j || {}), date: k, done: [j?.done, raw].filter(Boolean).join('\n'), linkedProjectIds: [...new Set([...(j?.linkedProjectIds || []), projectId!])] })
      s.toast({ title: 'Добавлено в журнал', icon: 'NotebookPen' })
    } else {
      s.addNote({ text: raw, projectId, category, kind })
      if (kind === 'idea') {
        const j = s.journal.find(x => x.date === dayKey())
        if (j) s.upsertJournal({ ...j, ideas: [j.ideas, raw].filter(Boolean).join('\n') })
      }
      s.toast({ title: kind === 'idea' ? 'Идея сохранена' : 'Заметка во входящих', text: 'Разберёшь во «Входящих»', icon: 'Inbox' })
    }
    setText(''); setOv({})
    close()
  }

  const inbox = s.notes.filter(n => !n.processed).length
  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="modal" style={{ width: 'min(680px,100%)' }}>
        <div style={{ padding: '18px 20px 10px' }}>
          <div className="row between" style={{ marginBottom: 8 }}>
            <span className="eyebrow row" style={{ gap: 6 }}><Zap size={13} className="gold" />Быстрая запись</span>
            <button className="btn ghost sm" onClick={() => { close(); s.go('inbox') }}><Inbox size={13} />Входящие {inbox > 0 && <b className="gold">{inbox}</b>}</button>
          </div>
          <textarea ref={ref} className="quick-input" rows={3} value={text} placeholder="Что в голове? Например: «Кайто: анимация Rapid Slash до пятницы !!»"
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save() } if (e.key === 'Escape') close() }} />
        </div>
        {text.trim() && (
          <div style={{ padding: '6px 20px 16px' }} className="col">
            <div className="suggest"><span className="mute2" style={{ fontSize: 11, width: 74 }}>ТИП</span>
              {KINDS.map(([k, l]) => <span key={k} className={`pick${kind === k ? ' on' : ''}`} onClick={() => setOv({ ...ov, kind: k })}>{l}</span>)}
            </div>
            <div className="suggest"><span className="mute2" style={{ fontSize: 11, width: 74 }}>ПРОЕКТ</span>
              {s.projects.map(p => <span key={p.id} className={`pick${projectId === p.id ? ' on' : ''}`} onClick={() => setOv({ ...ov, projectId: p.id })}><Icon name={p.icon} size={11} style={{ marginRight: 4, verticalAlign: -1 }} />{p.short}</span>)}
              {g.auto && !ov.projectId && <span className="mute2" style={{ fontSize: 11 }}>· определено автоматически</span>}
            </div>
            {kind === 'task' && <>
              <div className="suggest"><span className="mute2" style={{ fontSize: 11, width: 74 }}>РАЗДЕЛ</span>
                {TASK_CATEGORIES.map(c => <span key={c} className={`pick${category === c ? ' on' : ''}`} onClick={() => setOv({ ...ov, category: c })}>{c}</span>)}
              </div>
              <div className="suggest"><span className="mute2" style={{ fontSize: 11, width: 74 }}>ПРИОРИТЕТ</span>
                {(['low', 'mid', 'high', 'critical'] as Priority[]).map(p => <span key={p} className={`pick${priority === p ? ' on' : ''}`} onClick={() => setOv({ ...ov, priority: p })}>{priorityLabel[p]}</span>)}
                <span className="mute2" style={{ fontSize: 11, marginLeft: 8 }}>СРОК</span>
                <input type="date" className="input" style={{ width: 150, padding: '4px 8px' }} value={due || ''} onChange={e => setOv({ ...ov, due: e.target.value || null })} />
                {due && <span className="gold" style={{ fontSize: 12 }}>{fmtDate(due)}</span>}
              </div>
              {g.entity && <div className="mute" style={{ fontSize: 12 }}>Привяжется к: <b className="gold">{g.entity.name}</b></div>}
            </>}
          </div>
        )}
        <div className="modal-foot" style={{ justifyContent: 'space-between' }}>
          <span className="mute2" style={{ fontSize: 12 }}>Несколько строк = несколько задач · <span className="kbd">Shift+Enter</span> новая строка</span>
          <button className="btn gold" onClick={save} disabled={!text.trim()}><CornerDownLeft size={14} />Сохранить</button>
        </div>
      </div>
    </div>
  )
}
