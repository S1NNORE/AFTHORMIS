import { useState } from 'react'
import { Plus, Bug, Lightbulb, Wrench, Upload, Trash2, Copy, ListPlus, Search, X } from 'lucide-react'
import { useStore } from '../store'
import { Modal, Seg, Empty, Thumb } from '../components/ui'
import { AiChat } from '../components/AiChat'
import { SECTIONS } from '../nav'
import type { Issue } from '../types'
import { uid, ago } from '../util'
import { uploadFiles } from './Gallery'

const KIND = { bug: { label: 'Баг', icon: Bug, color: '#FF5C5C' }, improvement: { label: 'Улучшение', icon: Wrench, color: '#4FA8FF' }, idea: { label: 'Идея', icon: Lightbulb, color: '#FFD166' } } as const
const SEV = { blocker: { label: 'Блокер', color: '#FF2E63' }, high: { label: 'Важно', color: '#FF9F43' }, mid: { label: 'Средне', color: '#4FA8FF' }, low: { label: 'Мелочь', color: '#646A88' } } as const
const STATUS = { open: 'Открыто', progress: 'Делаю', done: 'Сделано', wontfix: 'Не буду' } as const
const SEV_RANK = { blocker: 0, high: 1, mid: 2, low: 3 }

const guessKind = (t: string): Issue['kind'] => /баг|ошибк|не работ|слом|краш|вылет|не по центр|криво|съезжа|не открыва|пропада|bug/i.test(t) ? 'bug' : /иде|а что если|можно бы|было бы круто/i.test(t) ? 'idea' : 'improvement'
const guessSev = (t: string): Issue['severity'] => /вылет|краш|потер|не запуска|блок|срочно|!!/i.test(t) ? 'blocker' : /важн|сильно|мешает|!/i.test(t) ? 'high' : /мелоч|немного|чуть/i.test(t) ? 'low' : 'mid'

function useAreas() {
  const s = useStore()
  return [['app', 'AFTHORMIS (это приложение)'] as const, ...s.projects.map(p => [p.id, p.name] as const), ...SECTIONS.map(x => ['sec:' + x.id, 'Раздел: ' + x.label] as const)]
}

function IssueForm({ init, onClose }: { init: Partial<Issue>; onClose: () => void }) {
  const s = useStore()
  const areas = useAreas()
  const [f, setF] = useState<Partial<Issue>>({ kind: 'bug', severity: 'mid', status: 'open', area: 'app', steps: '', mediaIds: [], ...init })
  const addFiles = async (files: FileList | File[]) => { const ids = await uploadFiles(files, { tags: ['доработка'], hidden: true, caption: f.title || 'скриншот бага', projectId: f.area && !f.area.includes(':') && f.area !== 'app' ? f.area : undefined }); setF(x => ({ ...x, mediaIds: [...(x.mediaIds || []), ...ids] })) }
  const save = () => {
    if (!f.title?.trim()) return
    const item = { ...f, title: f.title.trim() } as Issue
    if (f.id) s.patch('issues', f.id, { ...item, doneAt: item.status === 'done' ? item.doneAt || Date.now() : undefined })
    else s.put('issues', { ...item, id: uid(), createdAt: Date.now() })
    onClose()
  }
  return (
    <Modal title={f.id ? 'Доработка' : 'Новая доработка'} onClose={onClose} foot={<>
      {f.id && <button className="btn danger" onClick={() => { s.remove('issues', f.id!); onClose() }}><Trash2 size={14} /></button>}
      <button className="btn gold" onClick={save}>Сохранить</button></>}>
      <div className="col" style={{ gap: 12 }} onPaste={e => { const fl = Array.from(e.clipboardData.files); if (fl.length) { e.preventDefault(); addFiles(fl) } }}>
        <input className="input" autoFocus style={{ fontWeight: 700 }} placeholder="Коротко: что не так или что улучшить" value={f.title || ''} onChange={e => setF({ ...f, title: e.target.value, ...(f.id ? {} : { kind: guessKind(e.target.value), severity: guessSev(e.target.value) }) })} />
        <div className="row wrap" style={{ gap: 6 }}>{(Object.keys(KIND) as Issue['kind'][]).map(k => { const K = KIND[k]; return <span key={k} className={`pick${f.kind === k ? ' on' : ''}`} onClick={() => setF({ ...f, kind: k })}><K.icon size={12} color={K.color} style={{ marginRight: 5, verticalAlign: -1 }} />{K.label}</span> })}</div>
        <div className="grid g2">
          <label className="field"><span>Где</span><select className="select" value={f.area} onChange={e => setF({ ...f, area: e.target.value })}>{areas.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="field"><span>Насколько важно</span><select className="select" value={f.severity} onChange={e => setF({ ...f, severity: e.target.value as any })}>{Object.entries(SEV).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        </div>
        <label className="field"><span>{f.kind === 'bug' ? 'Как воспроизвести / что происходит' : 'Что именно сделать'}</span><textarea className="textarea" rows={4} value={f.steps} placeholder={f.kind === 'bug' ? '1. Открыть…\n2. Нажать…\nНа айфоне / на ПК?' : ''} onChange={e => setF({ ...f, steps: e.target.value })} /></label>
        {f.kind === 'bug' && <label className="field"><span>Как должно быть</span><input className="input" value={f.expected || ''} onChange={e => setF({ ...f, expected: e.target.value })} /></label>}
        <div>
          <div className="row wrap" style={{ gap: 8 }}>
            {f.mediaIds!.map(id => <div key={id} style={{ position: 'relative' }}><Thumb id={id} style={{ width: 110, height: 72, objectFit: 'cover', borderRadius: 8 }} /><button className="btn sm" style={{ position: 'absolute', top: 3, right: 3, padding: 3 }} onClick={() => setF({ ...f, mediaIds: f.mediaIds!.filter(x => x !== id) })}><X size={11} /></button></div>)}
            <label className="btn sm"><Upload size={13} />Скриншот или видео<input type="file" multiple accept="image/*,video/*" hidden onChange={e => addFiles(e.target.files!)} /></label>
          </div>
          <div className="mute2" style={{ fontSize: 11.5, marginTop: 5 }}>Можно вставить скриншот прямо из буфера — Ctrl+V</div>
        </div>
        {f.id && <Seg value={f.status!} onChange={v => setF({ ...f, status: v })} options={Object.entries(STATUS) as any} />}
      </div>
    </Modal>
  )
}

export const issuesMarkdown = (list: Issue[], areaName: (a: string) => string) => list.map(i => `- [${i.status === 'done' ? 'x' : ' '}] **${KIND[i.kind].label} · ${SEV[i.severity].label}** — ${i.title} _(${areaName(i.area)})_${i.steps ? '\n  ' + i.steps.replace(/\n/g, '\n  ') : ''}${i.expected ? `\n  Ожидается: ${i.expected}` : ''}`).join('\n')

export default function Issues() {
  const s = useStore()
  const areas = useAreas()
  const areaName = (a: string) => areas.find(x => x[0] === a)?.[1] || a
  const [tab, setTab] = useState<'open' | 'done' | 'ai'>('open')
  const [edit, setEdit] = useState<Partial<Issue> | null>(null)
  const [area, setArea] = useState(''), [kind, setKind] = useState(''), [q, setQ] = useState('')
  const [quick, setQuick] = useState('')
  const [copied, setCopied] = useState(false)
  const open = s.issues.filter(i => i.status === 'open' || i.status === 'progress')
  const list = s.issues.filter(i => (tab === 'open' ? (i.status === 'open' || i.status === 'progress') : (i.status === 'done' || i.status === 'wontfix')) && (!area || i.area === area) && (!kind || i.kind === kind) && (!q || (i.title + i.steps).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (a.status === 'progress' ? -1 : 0) - (b.status === 'progress' ? -1 : 0) || SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.createdAt - a.createdAt)
  const addQuick = () => { const t = quick.trim(); if (!t) return; s.put('issues', { id: uid(), title: t, kind: guessKind(t), severity: guessSev(t), status: 'open', area: area || 'app', steps: '', mediaIds: [], createdAt: Date.now() }); setQuick('') }
  const toTask = (i: Issue) => {
    const projectId = !i.area.includes(':') && i.area !== 'app' ? i.area : s.settings.activeProjectId || s.projects[0]?.id
    if (!projectId) return
    const t = s.addTask({ projectId, title: (i.kind === 'bug' ? 'Баг: ' : '') + i.title, category: 'Testing', priority: i.severity === 'blocker' ? 'critical' : i.severity === 'high' ? 'high' : 'mid', description: [i.steps, i.expected && 'Ожидается: ' + i.expected].filter(Boolean).join('\n\n') } as any)
    s.patch('issues', i.id, { taskId: t.id, status: 'progress' })
  }

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Баги и улучшения на потом</div><div className="h1" style={{ marginTop: 6 }}>Доработки</div></div>
        <div className="row"><Seg value={tab} onChange={setTab} options={[['open', `Открыто · ${open.length}`], ['done', 'Сделано'], ['ai', 'ИИ']]} /><button className="btn gold" onClick={() => setEdit({ area: area || 'app' })}><Plus size={15} />Добавить</button></div>
      </div>
      {tab === 'ai' ? <AiChat section="work" /> : <>
        <div className="grid g4 keep2" style={{ marginBottom: 16 }}>
          {(Object.keys(KIND) as Issue['kind'][]).map(k => { const K = KIND[k]; const n = open.filter(i => i.kind === k).length; return (
            <div key={k} className="panel" style={{ padding: 14, cursor: 'pointer', borderColor: kind === k ? K.color + '88' : undefined }} onClick={() => setKind(kind === k ? '' : k)}>
              <div className="row mute" style={{ gap: 6, fontSize: 12 }}><K.icon size={14} color={K.color} />{K.label}</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{n}</div></div>) })}
          <div className="panel" style={{ padding: 14 }}><div className="row mute" style={{ gap: 6, fontSize: 12 }}>Блокеры и важное</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: open.some(i => i.severity === 'blocker') ? SEV.blocker.color : undefined }}>{open.filter(i => i.severity === 'blocker' || i.severity === 'high').length}</div></div>
        </div>
        <div className="row wrap" style={{ marginBottom: 14, gap: 8 }}>
          <div className="search" style={{ flex: '2 1 320px', cursor: 'auto' }}><Plus size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Быстро: «на айфоне панель выше чем надо» — Enter" value={quick} onChange={e => setQuick(e.target.value)} onKeyDown={e => e.key === 'Enter' && addQuick()} /></div>
          <div className="search" style={{ flex: '1 1 160px', cursor: 'auto' }}><Search size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Поиск" value={q} onChange={e => setQ(e.target.value)} /></div>
          <select className="select" style={{ width: 'auto' }} value={area} onChange={e => setArea(e.target.value)}><option value="">Везде</option>{areas.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button className="btn sm" onClick={() => { navigator.clipboard.writeText(`# Доработки\n\n${issuesMarkdown(list, areaName)}`); setCopied(true); setTimeout(() => setCopied(false), 1500) }}><Copy size={13} />{copied ? 'Скопировано' : 'Список для Claude'}</button>
        </div>
        {list.length ? <div className="col" style={{ gap: 7 }}>{list.map(i => { const K = KIND[i.kind]; return (
          <div key={i.id} className="issue-row" style={{ opacity: i.status === 'done' || i.status === 'wontfix' ? .6 : 1 }} onClick={() => setEdit(i)}>
            <span className="sev" style={{ background: SEV[i.severity].color }} title={SEV[i.severity].label} />
            <K.icon size={16} color={K.color} style={{ flex: 'none' }} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 650, fontSize: 14, textDecoration: i.status === 'done' ? 'line-through' : undefined }}>{i.title}</div>
              <div className="mute2" style={{ fontSize: 11.5, marginTop: 2 }}>{areaName(i.area)} · {ago(i.createdAt)}{i.mediaIds.length ? ` · 📎 ${i.mediaIds.length}` : ''}{i.status === 'progress' ? ' · ⏳ делаю' : ''}</div>
            </div>
            {i.mediaIds[0] && <Thumb id={i.mediaIds[0]} style={{ width: 56, height: 38, objectFit: 'cover', borderRadius: 6 }} />}
            {i.status === 'open' && <button className="btn sm hide-m" title="Сделать задачей на доске" onClick={e => { e.stopPropagation(); toTask(i) }}><ListPlus size={13} /></button>}
            {i.status !== 'done' && <button className="btn sm" title="Готово" onClick={e => { e.stopPropagation(); s.patch('issues', i.id, { status: 'done', doneAt: Date.now() }); if (i.taskId) s.setStatus(i.taskId, 'done') }}>✓</button>}
          </div>) })}</div>
          : <Empty icon="Bug" title={tab === 'open' ? 'Всё починено' : 'Пока ничего не сделано'} text="Записывай сюда баги и идеи улучшений — приложения, игры или любого раздела. Сядешь как-нибудь и разберёшь всё разом." />}
      </>}
      {edit && <IssueForm init={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
