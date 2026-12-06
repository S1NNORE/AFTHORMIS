import { useEffect, useState, type ReactNode, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'

/** Модалки рендерятся поверх всего приложения, а не внутри страницы */
export const Portal = ({ children }: { children: ReactNode }) => createPortal(children, document.body)
import { X, Flame, Check, Skull, Link2, Image as ImageIcon, CalendarDays, ListChecks, Play } from 'lucide-react'
import { blobUrl } from '../media'
import { useStore } from '../store'
import type { Task, Project } from '../types'
import { taskHeat, heatLabel, fmtDate, priorityLabel } from '../util'
import { Icon } from './icons'

export const PRIO_COLOR = { low: '#646A88', mid: '#4FA8FF', high: '#FF9F43', critical: '#FF4D4D' }

export function Bar({ v, color, thin, style }: { v: number; color?: string; thin?: boolean; style?: CSSProperties }) {
  return (
    <div className={`bar${thin ? ' thin' : ''}`} style={style}>
      <i style={{ width: `${Math.max(0, Math.min(100, v))}%`, ...(color ? { background: `linear-gradient(90deg, ${color}99, ${color})` } : {}) }} />
    </div>
  )
}

export function Ring({ v, size = 120, stroke = 9, color = 'var(--gold)', children, track = 'rgba(255,255,255,.06)' }:
  { v: number; size?: number; stroke?: number; color?: string; children?: ReactNode; track?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const [shown, setShown] = useState(0)
  useEffect(() => { const t = setTimeout(() => setShown(v), 60); return () => clearTimeout(t) }, [v])
  return (
    <div style={{ width: size, height: size, position: 'relative', display: 'grid', placeItems: 'center', flex: 'none' }}>
      <svg width={size} height={size} style={{ position: 'absolute', transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)', filter: `drop-shadow(0 0 6px ${color}66)` }} />
      </svg>
      <div style={{ position: 'relative', textAlign: 'center' }}>{children}</div>
    </div>
  )
}

export function Modal({ title, onClose, children, foot, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <Portal><div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`}>
        <div className="modal-head"><div className="h2">{title}</div><button className="btn ghost icon" onClick={onClose}><X size={18} /></button></div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div></Portal>
  )
}

export function HeatBadge({ t }: { t: Task }) {
  const h = taskHeat(t)
  if (h === 'none') return null
  return <span className={`heat ${h}`}>{h === 'overdue' ? <Skull size={11} /> : <Flame size={11} />}{heatLabel[h]}</span>
}

export function Chk({ on, onClick, size = 18 }: { on: boolean; onClick?: () => void; size?: number }) {
  return <span className={`chk${on ? ' on' : ''}`} style={{ width: size, height: size }} onClick={e => { e.stopPropagation(); onClick?.() }}>{on && <Check size={size - 6} strokeWidth={3.2} />}</span>
}

export function ProjBadge({ p }: { p?: Project }) {
  if (!p) return null
  return <span className="tag" style={{ color: p.color, borderColor: p.color + '44', background: p.color + '12' }}><Icon name={p.icon} size={11} />{p.short}</span>
}

export function TaskRow({ t, compact, showProject = true }: { t: Task; compact?: boolean; showProject?: boolean }) {
  const { projects, entities, go, setStatus } = useStore()
  const p = projects.find(x => x.id === t.projectId)
  const e = entities.find(x => x.id === t.entityId)
  const h = taskHeat(t)
  const cl = t.checklist.length
  return (
    <div className={`task${t.status === 'done' ? ' done' : ''}${h === 'fire' || h === 'overdue' ? ` burning ${h}` : ''}`} onClick={() => go('task', { id: t.id })}>
      <span className="prio" style={{ background: PRIO_COLOR[t.priority] }} title={priorityLabel[t.priority]} />
      <Chk on={t.status === 'done'} onClick={() => setStatus(t.id, t.status === 'done' ? 'todo' : 'done')} />
      {t.cover && !compact && <div style={{ width: 44, height: 44, borderRadius: 8, overflow: 'hidden', flex: 'none' }}><Thumb id={t.cover} style={{ width: 44, height: 44, objectFit: 'cover' }} /></div>}
      <div className="grow">
        <div className="task-title">{t.title}</div>
        {!compact && (
          <div className="task-meta">
            {showProject && <ProjBadge p={p} />}
            <span className="tag">{t.category}</span>
            {e && <span className="tag gold">{e.name}</span>}
            {t.status === 'doing' && <span className="tag" style={{ color: 'var(--ok)' }}><Play size={10} />в работе</span>}
            {t.due && <span className="tag"><CalendarDays size={11} />{fmtDate(t.due)}</span>}
            {cl > 0 && <span className="tag"><ListChecks size={11} />{t.checklist.filter(c => c.done).length}/{cl}</span>}
            {t.links.length > 0 && <span className="tag"><Link2 size={11} />{t.links.length}</span>}
            {t.mediaIds.length > 0 && <span className="tag"><ImageIcon size={11} />{t.mediaIds.length}</span>}
            <HeatBadge t={t} />
          </div>
        )}
      </div>
      {compact && <HeatBadge t={t} />}
    </div>
  )
}

export function useBlobUrl(id?: string) {
  const [u, setU] = useState('')
  useEffect(() => { let on = true; if (id) blobUrl(id).then(x => on && setU(x)); else setU(''); return () => { on = false } }, [id])
  return u
}

export function Thumb({ id, video, style, full }: { id: string; video?: boolean; style?: CSSProperties; full?: boolean }) {
  const thumb = useBlobUrl(full ? id : id + ':thumb')
  const orig = useBlobUrl(!thumb && !full ? id : undefined)
  const src = thumb || orig
  if (!src) return <div style={{ aspectRatio: '16/10', background: 'var(--bg2)', ...style }} />
  if (video && full) return <video src={src} style={style} controls playsInline />
  return <img src={src} style={style} loading="lazy" alt="" />
}

export function Empty({ icon, title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div style={{ display: 'grid', placeItems: 'center', marginBottom: 10, color: 'var(--line2)' }}><Icon name={icon || 'Sparkles'} size={34} /></div>
      <div className="h3" style={{ color: 'var(--mute)' }}>{title}</div>
      {text && <div style={{ marginTop: 4, fontSize: 13 }}>{text}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

/** Мини-рендер Markdown: заголовки, списки, жирный */
export function MD({ text }: { text: string }) {
  const lines = text.split('\n')
  const out: ReactNode[] = []
  let list: ReactNode[] = []
  const flush = () => { if (list.length) { out.push(<ul key={out.length}>{list}</ul>); list = [] } }
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => p.startsWith('**') ? <b key={i} className="gold">{p.slice(2, -2)}</b> : p)
  lines.forEach((l, i) => {
    if (/^#{1,3} /.test(l)) { flush(); out.push(<h2 key={i}>{l.replace(/^#+ /, '')}</h2>) }
    else if (/^\s*- /.test(l)) list.push(<li key={i}>{inline(l.replace(/^\s*- (\[[ x]\] )?/, ''))}</li>)
    else if (l.trim()) { flush(); out.push(<p key={i}>{inline(l)}</p>) }
  })
  flush()
  return <div className="md">{out}</div>
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void }) {
  return <div className="seg">{options.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>
}
