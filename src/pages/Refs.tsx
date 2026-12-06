import { useState } from 'react'
import { Plus, ExternalLink, Search, Pin, Trash2, Play, Check, Eye, Link2, Upload } from 'lucide-react'
import { useStore } from '../store'
import { Modal, Seg, Empty, Thumb } from '../components/ui'
import { Icon } from '../components/icons'
import { AiChat } from '../components/AiChat'
import type { RefItem, RefKind } from '../types'
import { uid, fmtDate } from '../util'
import { uploadFiles } from './Gallery'

const KIND: Record<RefKind, { label: string; icon: string }> = {
  video: { label: 'Видео', icon: 'Film' }, tutorial: { label: 'Туториал', icon: 'GraduationCap' }, article: { label: 'Статья', icon: 'BookOpen' },
  image: { label: 'Картинка', icon: 'Image' }, audio: { label: 'Аудио', icon: 'Music' }, other: { label: 'Другое', icon: 'Star' },
}
const STATUS = { todo: 'Посмотреть', seen: 'Просмотрено', used: 'Использовано' } as const

/** Превью YouTube без запросов в интернет из кода: картинка грузится браузером напрямую */
export const ytId = (u?: string) => u?.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)?.[1]
const guessKind = (u: string): RefKind => /youtu|vimeo|tiktok|twitch|\.mp4/.test(u) ? 'video' : /\.(png|jpe?g|gif|webp)/.test(u) || /artstation|pinterest|dribbble|behance/.test(u) ? 'image' : /udemy|coursera|course|tutorial|урок/.test(u) ? 'tutorial' : 'article'

function RefForm({ init, onClose }: { init?: Partial<RefItem>; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<Partial<RefItem>>({ kind: 'video', status: 'todo', tags: [], note: '', takeaways: '', ...init })
  const save = () => {
    if (!f.title?.trim() && !f.url) return
    const item = { ...f, title: f.title?.trim() || f.url! } as RefItem
    if (f.id) s.patch('refs', f.id, item); else s.put('refs', { ...item, id: uid(), createdAt: Date.now() })
    onClose()
  }
  return (
    <Modal title={f.id ? 'Референс' : 'Новый референс'} onClose={onClose} foot={<button className="btn gold" onClick={save}>Сохранить</button>}>
      <div className="col" style={{ gap: 12 }}>
        <input className="input" autoFocus placeholder="Ссылка: YouTube, статья, ArtStation…" value={f.url || ''} onChange={e => setF({ ...f, url: e.target.value, kind: f.id ? f.kind : guessKind(e.target.value) })} />
        <input className="input" style={{ fontWeight: 700 }} placeholder="Название" value={f.title || ''} onChange={e => setF({ ...f, title: e.target.value })} />
        <div className="row wrap" style={{ gap: 6 }}>{(Object.keys(KIND) as RefKind[]).map(k => <span key={k} className={`pick${f.kind === k ? ' on' : ''}`} onClick={() => setF({ ...f, kind: k })}>{KIND[k].label}</span>)}</div>
        <div className="grid g2">
          <label className="field"><span>Для проекта</span><select className="select" value={f.projectId || ''} onChange={e => setF({ ...f, projectId: e.target.value || undefined })}><option value="">—</option>{s.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="field"><span>Для навыка</span><select className="select" value={f.skillId || ''} onChange={e => setF({ ...f, skillId: e.target.value || undefined })}><option value="">—</option>{s.skills.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        </div>
        <label className="field"><span>Теги через запятую</span><input className="input" value={f.tags!.join(', ')} placeholder="анимация, VFX, UI, левел-дизайн" onChange={e => setF({ ...f, tags: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></label>
        <label className="field"><span>Зачем сохранил</span><textarea className="textarea" rows={2} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></label>
        <label className="field"><span>Что взять себе</span><textarea className="textarea" rows={3} value={f.takeaways} placeholder="Приём, тайминг, подача, решение…" onChange={e => setF({ ...f, takeaways: e.target.value })} /></label>
        <div className="row"><Seg value={f.status!} onChange={v => setF({ ...f, status: v })} options={Object.entries(STATUS) as any} />
          <label className="btn sm"><Upload size={13} />Свой файл<input type="file" accept="image/*,video/*" hidden onChange={async e => { const [id] = await uploadFiles(e.target.files!, { tags: ['референс'], caption: f.title || '' }); setF({ ...f, mediaId: id, title: f.title || e.target.files![0].name }) }} /></label></div>
      </div>
    </Modal>
  )
}

function Card({ r, onOpen }: { r: RefItem; onOpen: () => void }) {
  const s = useStore()
  const yt = ytId(r.url)
  const p = s.projects.find(x => x.id === r.projectId)
  return (
    <div className="mcard" style={{ opacity: r.status === 'used' ? .7 : 1 }} onClick={onOpen}>
      <div style={{ aspectRatio: '16/9', background: 'var(--bg2)', position: 'relative', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
        {r.mediaId ? <Thumb id={r.mediaId} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : yt ? <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" /> : <Icon name={KIND[r.kind].icon} size={30} className="mute2" />}
        {yt && <span style={{ position: 'absolute', width: 44, height: 44, borderRadius: '50%', background: 'rgba(0,0,0,.6)', display: 'grid', placeItems: 'center' }}><Play size={18} color="#fff" /></span>}
        <span className="badge tag" style={{ background: 'rgba(0,0,0,.65)' }}>{KIND[r.kind].label}</span>
        {r.pinned && <Pin size={14} className="gold" style={{ position: 'absolute', top: 9, right: 9 }} />}
      </div>
      <div className="cap">
        <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.3 }}>{r.title}</div>
        {r.takeaways && <div className="mute" style={{ fontSize: 12, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>💡 {r.takeaways}</div>}
        <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>
          <span className="tag" style={{ color: r.status === 'todo' ? 'var(--info)' : r.status === 'used' ? 'var(--ok)' : undefined }}>{STATUS[r.status]}</span>
          {p && <span className="tag" style={{ color: p.color }}>{p.short}</span>}
          {r.tags.slice(0, 3).map(t => <span key={t} className="tag">#{t}</span>)}
        </div>
      </div>
    </div>
  )
}

export default function Refs() {
  const s = useStore()
  const [tab, setTab] = useState<'all' | 'todo' | 'ai'>('all')
  const [edit, setEdit] = useState<Partial<RefItem> | null>(null)
  const [view, setView] = useState<RefItem | null>(null)
  const [q, setQ] = useState(''), [tag, setTag] = useState(''), [pid, setPid] = useState('')
  const [quick, setQuick] = useState('')
  const tags = [...new Set(s.refs.flatMap(r => r.tags))]
  const list = s.refs.filter(r => (tab !== 'todo' || r.status === 'todo') && (!tag || r.tags.includes(tag)) && (!pid || r.projectId === pid) && (!q || (r.title + r.note + r.takeaways + r.tags.join(' ')).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt)
  const addQuick = () => { const u = quick.trim(); if (!u) return; if (/^https?:\/\//.test(u)) setEdit({ url: u, kind: guessKind(u) }); else setEdit({ title: u }); setQuick('') }
  const yt = ytId(view?.url)

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Видео, туториалы, вдохновение</div><div className="h1" style={{ marginTop: 6 }}>Референсы</div></div>
        <div className="row"><Seg value={tab} onChange={setTab} options={[['all', `Все · ${s.refs.length}`], ['todo', `Посмотреть · ${s.refs.filter(r => r.status === 'todo').length}`], ['ai', 'ИИ']]} /><button className="btn gold" onClick={() => setEdit({})}><Plus size={15} />Добавить</button></div>
      </div>
      {tab === 'ai' ? <AiChat section="refs" /> : <>
        <div className="row wrap" style={{ marginBottom: 16, gap: 8 }}>
          <div className="search" style={{ flex: '2 1 320px', cursor: 'auto' }}><Link2 size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Вставь ссылку и нажми Enter — сохраню на потом" value={quick} onChange={e => setQuick(e.target.value)} onKeyDown={e => e.key === 'Enter' && addQuick()} /></div>
          <div className="search" style={{ flex: '1 1 180px', cursor: 'auto' }}><Search size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Поиск" value={q} onChange={e => setQ(e.target.value)} /></div>
          <select className="select" style={{ width: 'auto' }} value={pid} onChange={e => setPid(e.target.value)}><option value="">Все проекты</option>{s.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </div>
        {tags.length > 0 && <div className="row wrap" style={{ gap: 6, marginBottom: 16 }}>{tags.map(t => <span key={t} className={`pick${tag === t ? ' on' : ''}`} onClick={() => setTag(tag === t ? '' : t)}>#{t}</span>)}</div>}
        {list.length ? <div className="masonry">{list.map(r => <Card key={r.id} r={r} onOpen={() => setView(r)} />)}</div>
          : <Empty icon="Film" title="Здесь будут референсы" text="Видео, которые нужно посмотреть для новой механики, анимации или арта. Вставь ссылку выше." />}
      </>}
      {view && (
        <Modal wide title={view.title} onClose={() => setView(null)} foot={<>
          <button className="btn danger" onClick={() => { s.remove('refs', view.id); setView(null) }}><Trash2 size={14} /></button>
          <button className="btn" onClick={() => { s.patch('refs', view.id, { pinned: !view.pinned }); setView({ ...view, pinned: !view.pinned }) }}><Pin size={14} />{view.pinned ? 'Открепить' : 'Закрепить'}</button>
          {view.url && <a className="btn" href={view.url} target="_blank" rel="noreferrer"><ExternalLink size={14} />Открыть</a>}
          <button className="btn" onClick={() => { setEdit(view); setView(null) }}>Изменить</button>
          {view.status === 'todo' && <button className="btn gold" onClick={() => { s.patch('refs', view.id, { status: 'seen' }); setView(null) }}><Eye size={14} />Просмотрено</button>}
          {view.status === 'seen' && <button className="btn gold" onClick={() => { s.patch('refs', view.id, { status: 'used' }); setView(null) }}><Check size={14} />Использовал</button>}
        </>}>
          {yt ? <div style={{ aspectRatio: '16/9', borderRadius: 12, overflow: 'hidden', background: '#000' }}><iframe src={`https://www.youtube-nocookie.com/embed/${yt}`} style={{ width: '100%', height: '100%', border: 0 }} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen title={view.title} /></div>
            : view.mediaId ? <Thumb id={view.mediaId} full style={{ width: '100%', borderRadius: 12 }} /> : null}
          <div className="grid g2" style={{ marginTop: 14 }}>
            <div><div className="eyebrow">Зачем сохранил</div><div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{view.note || '—'}</div></div>
            <div><div className="eyebrow">Что взять себе</div><textarea className="textarea" rows={4} defaultValue={view.takeaways} onBlur={e => s.patch('refs', view.id, { takeaways: e.target.value })} /></div>
          </div>
          <div className="mute2" style={{ fontSize: 12, marginTop: 8 }}>Добавлено {fmtDate(view.createdAt)}</div>
        </Modal>
      )}
      {edit && <RefForm init={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
