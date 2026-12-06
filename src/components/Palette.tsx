import { useMemo, useState, useEffect, useRef } from 'react'
import { Search, Bot, ArrowRight } from 'lucide-react'
import { useStore } from '../store'
import { NAV } from '../nav'
import { Icon } from './icons'
import { runAssistant } from '../assistant'

interface Item { id: string; label: string; sub?: string; icon: string; run: () => void }

export function Palette() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { ref.current?.focus() }, [])
  const close = () => s.setUI({ paletteOpen: false })

  const items = useMemo<Item[]>(() => {
    const l = q.toLowerCase().trim()
    const res: Item[] = []
    if (l.length > 2) res.push({ id: 'ai', label: `Спросить помощника: «${q}»`, sub: 'создаст задачу, обновит персонажа или покажет отчёт', icon: 'Bot', run: () => { const r = runAssistant(q); s.toast({ title: 'Помощник', text: r.text.replace(/[#*]/g, '').slice(0, 160), icon: 'Bot' }) } })
    for (const n of NAV) if (!l || n.label.toLowerCase().includes(l)) res.push({ id: 'nav' + n.id, label: n.label, sub: 'Раздел', icon: n.icon, run: () => s.go(n.id) })
    if (l) {
      for (const p of s.projects) if (p.name.toLowerCase().includes(l) || p.short.toLowerCase().includes(l)) res.push({ id: p.id, label: p.name, sub: 'Проект', icon: p.icon, run: () => s.go('project', { id: p.id }) })
      for (const e of s.entities) if (e.name.toLowerCase().includes(l)) res.push({ id: e.id, label: e.name, sub: e.kind === 'character' ? 'Персонаж' : 'Система', icon: 'UserCheck', run: () => s.go('entity', { id: e.id }) })
      for (const t of s.tasks) if (t.title.toLowerCase().includes(l)) res.push({ id: t.id, label: t.title, sub: `Задача · ${s.projects.find(p => p.id === t.projectId)?.short}`, icon: t.status === 'done' ? 'CheckCircle2' : 'Target', run: () => s.go('task', { id: t.id }) })
      for (const t of s.titles) if (t.name.toLowerCase().includes(l)) res.push({ id: t.id, label: t.name, sub: 'Досуг', icon: 'Gamepad2', run: () => s.go('title', { id: t.id }) })
      for (const j of s.journal) if ((j.done + j.ideas + j.wordOfDay).toLowerCase().includes(l)) res.push({ id: j.id, label: `Журнал ${j.date}`, sub: j.done.slice(0, 60), icon: 'NotebookPen', run: () => s.go('journal', { date: j.date }) })
    }
    return res.slice(0, 40)
  }, [q, s.projects, s.entities, s.tasks, s.journal, s.titles])

  const run = (it?: Item) => { if (!it) return; close(); it.run() }
  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="modal" style={{ width: 'min(640px,100%)' }}>
        <div className="row" style={{ padding: '14px 18px', borderBottom: '1px solid var(--line)' }}>
          <Search size={18} className="mute" />
          <input ref={ref} className="quick-input" style={{ fontSize: 16 }} placeholder="Поиск по всему или команда: «что осталось до беты»" value={q}
            onChange={e => { setQ(e.target.value); setI(0) }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(items.length - 1, x + 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(0, x - 1)) }
              if (e.key === 'Enter') run(items[i])
              if (e.key === 'Escape') close()
            }} />
        </div>
        <div style={{ maxHeight: '56vh', overflowY: 'auto', padding: 8 }}>
          {items.map((it, k) => (
            <div key={it.id + k} className="nav-item" style={k === i ? { background: 'var(--gold-dim)', color: 'var(--gold2)' } : undefined} onMouseEnter={() => setI(k)} onClick={() => run(it)}>
              {it.id === 'ai' ? <Bot size={16} /> : <Icon name={it.icon} size={16} />}
              <div className="grow"><div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.label}</div>{it.sub && <div className="mute2" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.sub}</div>}</div>
              {k === i && <ArrowRight size={14} />}
            </div>
          ))}
          {!items.length && <div className="empty">Ничего не найдено</div>}
        </div>
      </div>
    </div>
  )
}
