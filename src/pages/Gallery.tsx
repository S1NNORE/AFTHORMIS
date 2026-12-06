import { useEffect, useState, useRef } from 'react'
import { Upload, Trash2, Star, Columns2, Play, Pause, X, ChevronLeft, ChevronRight, Download, Image as Img } from 'lucide-react'
import { useStore } from '../store'
import { Thumb, Modal, Seg, Empty, useBlobUrl, ProjBadge, Portal } from '../components/ui'
import { putBlob, makeThumb, delBlob, getBlob } from '../media'
import { uid, dayKey, fmtDate, monthName, parseDay, download } from '../util'
import type { MediaItem } from '../types'

export async function uploadFiles(files: FileList | File[], meta: Partial<MediaItem> = {}) {
  const st = useStore.getState()
  const ids: string[] = []
  for (const f of Array.from(files)) {
    if (!/^(image|video)\//.test(f.type)) continue
    const id = uid()
    await putBlob(id, f)
    const th = await makeThumb(f)
    if (th) await putBlob(id + ':thumb', th)
    const taken = f.lastModified ? dayKey(f.lastModified) : dayKey()
    st.addMedia({
      id, name: f.name || 'screenshot.png', type: f.type.startsWith('video') ? 'video' : 'image', mime: f.type, tags: [], caption: '',
      createdAt: Date.now(), takenAt: taken > dayKey() ? dayKey() : taken, size: f.size,
      projectId: meta.projectId ?? st.settings.activeProjectId, ...meta,
    })
    ids.push(id)
  }
  if (ids.length) st.toast({ title: `Загружено: ${ids.length}`, text: 'Прогресс сохранён в галерее', icon: 'Camera' })
  return ids
}

function Compare({ a, b }: { a: string; b: string }) {
  const ua = useBlobUrl(a), ub = useBlobUrl(b)
  const [x, setX] = useState(50)
  const ref = useRef<HTMLDivElement>(null)
  const move = (cx: number) => { const r = ref.current!.getBoundingClientRect(); setX(Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100))) }
  return (
    <div ref={ref} className="compare" style={{ ['--x' as any]: x + '%' }}
      onMouseMove={e => e.buttons === 1 && move(e.clientX)} onMouseDown={e => move(e.clientX)} onTouchMove={e => move(e.touches[0].clientX)}>
      {ua && <img src={ua} alt="" />}
      {ub && <img src={ub} className="after" alt="" />}
      <div className="handle" />
      <span className="tag" style={{ position: 'absolute', left: 10, top: 10 }}>ДО</span>
      <span className="tag" style={{ position: 'absolute', right: 10, top: 10, color: 'var(--gold)' }}>ПОСЛЕ</span>
    </div>
  )
}

function Cinema({ list, onClose }: { list: MediaItem[]; onClose: () => void }) {
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(true)
  const s = useStore()
  const m = list[i]
  useEffect(() => {
    if (!play || m?.type === 'video') return
    const t = setTimeout(() => setI(x => (x + 1) % list.length), 4500)
    return () => clearTimeout(t)
  }, [i, play, list.length, m?.type])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') setI(x => (x + 1) % list.length); if (e.key === 'ArrowLeft') setI(x => (x - 1 + list.length) % list.length); if (e.key === ' ') setPlay(p => !p); if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [list.length])
  const url = useBlobUrl(m?.id)
  if (!m) return null
  const p = s.projects.find(x => x.id === m.projectId)
  return (
    <Portal><div className="overlay" style={{ background: '#03050A', padding: 0, placeItems: 'center', zIndex: 150 }}>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
        {url && (m.type === 'video'
          ? <video key={m.id} src={url} autoPlay muted={false} controls onEnded={() => setI(x => (x + 1) % list.length)} style={{ maxWidth: '100%', maxHeight: '100%' }} />
          : <img key={m.id} src={url} style={{ maxWidth: '100%', maxHeight: '100%', animation: 'kenburns 5s ease-out both' }} alt="" />)}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '30px 30px 24px', background: 'linear-gradient(transparent, rgba(0,0,0,.9))' }}>
        <div className="row between">
          <div><div className="eyebrow" style={{ color: 'var(--gold)' }}>{fmtDate(m.takenAt)} {parseDay(m.takenAt).getFullYear()} · {i + 1}/{list.length}</div><div className="h1" style={{ fontSize: 22, marginTop: 4 }}>{m.caption || m.name}</div></div>
          <div className="row"><ProjBadge p={p} />
            <button className="btn icon" onClick={() => setI(x => (x - 1 + list.length) % list.length)}><ChevronLeft size={16} /></button>
            <button className="btn icon" onClick={() => setPlay(!play)}>{play ? <Pause size={16} /> : <Play size={16} />}</button>
            <button className="btn icon" onClick={() => setI(x => (x + 1) % list.length)}><ChevronRight size={16} /></button>
            <button className="btn icon" onClick={onClose}><X size={16} /></button>
          </div>
        </div>
        <div className="row" style={{ gap: 3, marginTop: 14 }}>{list.map((x, k) => <i key={x.id} onClick={() => setI(k)} style={{ flex: 1, height: 3, borderRadius: 2, cursor: 'pointer', background: k <= i ? 'var(--gold)' : 'rgba(255,255,255,.2)' }} />)}</div>
      </div>
    </div></Portal>
  )
}

function Lightbox({ m, onClose, onNav }: { m: MediaItem; onClose: () => void; onNav: (d: number) => void }) {
  const s = useStore()
  const [tag, setTag] = useState('')
  const ents = s.entities.filter(e => e.projectId === m.projectId)
  return (
    <Modal wide title={m.caption || m.name} onClose={onClose} foot={<>
      <button className="btn danger" onClick={async () => { if (!confirm('Удалить медиа?')) return; await delBlob(m.id); await delBlob(m.id + ':thumb'); s.deleteMedia(m.id); onClose() }}><Trash2 size={14} />Удалить</button>
      <button className="btn" onClick={async () => { const b = await getBlob(m.id); if (b) download(m.name, b) }}><Download size={14} />Скачать</button>
      <button className="btn" onClick={() => { if (m.projectId) { s.updateProject(m.projectId, { cover: m.id }); s.toast({ title: 'Обложка проекта обновлена', icon: 'Image' }) } }}><Img size={14} />Сделать обложкой</button>
    </>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.8fr) minmax(240px,1fr)' }}>
        <div style={{ position: 'relative', background: '#000', borderRadius: 12, overflow: 'hidden', display: 'grid', placeItems: 'center', minHeight: 300 }}>
          <Thumb id={m.id} full video={m.type === 'video'} style={{ maxWidth: '100%', maxHeight: '64vh', display: 'block' }} />
          <button className="btn icon" style={{ position: 'absolute', left: 8, top: '50%' }} onClick={() => onNav(-1)}><ChevronLeft size={16} /></button>
          <button className="btn icon" style={{ position: 'absolute', right: 8, top: '50%' }} onClick={() => onNav(1)}><ChevronRight size={16} /></button>
        </div>
        <div className="col" style={{ gap: 12 }}>
          <label className="field"><span>Подпись</span><input className="input" value={m.caption} placeholder="Новая система боя, v2" onChange={e => s.updateMedia(m.id, { caption: e.target.value })} /></label>
          <label className="field"><span>Дата (как выглядело тогда)</span><input type="date" className="input" value={m.takenAt} onChange={e => s.updateMedia(m.id, { takenAt: e.target.value })} /></label>
          <label className="field"><span>Проект</span><select className="select" value={m.projectId || ''} onChange={e => s.updateMedia(m.id, { projectId: e.target.value || undefined, entityId: undefined })}><option value="">—</option>{s.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          {ents.length > 0 && <label className="field"><span>Персонаж / система</span><select className="select" value={m.entityId || ''} onChange={e => s.updateMedia(m.id, { entityId: e.target.value || undefined })}><option value="">—</option>{ents.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
          <div className="field"><span>Теги</span>
            <div className="row wrap" style={{ gap: 5 }}>{m.tags.map(t => <span key={t} className="tag" style={{ cursor: 'pointer' }} onClick={() => s.updateMedia(m.id, { tags: m.tags.filter(x => x !== t) })}>#{t} ×</span>)}</div>
            <input className="input" placeholder="концепт, vfx, ui… Enter" value={tag} onChange={e => setTag(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && tag.trim()) { s.updateMedia(m.id, { tags: [...new Set([...m.tags, tag.trim().replace(/^#/, '')])] }); setTag('') } }} />
          </div>
          <button className="btn" onClick={() => s.updateMedia(m.id, { favorite: !m.favorite })}><Star size={14} fill={m.favorite ? 'var(--gold)' : 'none'} color="var(--gold)" />{m.favorite ? 'В избранном' : 'В избранное'}</button>
          <div className="mute2" style={{ fontSize: 11.5 }}>{(m.size / 1024 / 1024).toFixed(2)} МБ · {m.mime}</div>
        </div>
      </div>
    </Modal>
  )
}

export default function Gallery() {
  const s = useStore()
  const [pid, setPid] = useState('all')
  const [tag, setTag] = useState('all')
  const [view, setView] = useState<'grid' | 'timeline' | 'compare'>('grid')
  const [open, setOpen] = useState<string | undefined>(s.params.open)
  const [pick, setPick] = useState<string[]>([])
  const [cinema, setCinema] = useState(false)
  const [dragOn, setDragOn] = useState(false)

  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || [])
      if (files.length) { e.preventDefault(); uploadFiles(files, pid !== 'all' ? { projectId: pid } : {}) }
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [pid])

  const tags = [...new Set(s.media.filter(m => !m.hidden).flatMap(m => m.tags))]
  const visible = s.media.filter(m => !m.hidden)
  const list = visible.filter(m => (pid === 'all' || m.projectId === pid) && (tag === 'all' || (tag === '★' ? m.favorite : m.tags.includes(tag))))
  const sorted = list.slice().sort((a, b) => b.takenAt.localeCompare(a.takenAt) || b.createdAt - a.createdAt)
  const cur = sorted.find(m => m.id === open)
  const months = [...new Set(sorted.map(m => m.takenAt.slice(0, 7)))]

  const togglePick = (id: string) => setPick(p => p.includes(id) ? p.filter(x => x !== id) : [...p.slice(-1), id])
  const pa = s.media.find(m => m.id === pick[0]), pb = s.media.find(m => m.id === pick[1])
  const [A, B] = pa && pb && pa.takenAt > pb.takenAt ? [pb, pa] : [pa, pb]

  const Card = ({ m }: { m: MediaItem }) => (
    <div className="mcard" style={pick.includes(m.id) ? { borderColor: 'var(--gold)', boxShadow: '0 0 0 2px var(--gold)' } : undefined} onClick={() => view === 'compare' ? togglePick(m.id) : setOpen(m.id)}>
      <Thumb id={m.id} />
      {m.type === 'video' && <span className="badge tag" style={{ background: 'rgba(0,0,0,.6)' }}><Play size={10} />видео</span>}
      {m.favorite && <Star size={14} fill="var(--gold)" color="var(--gold)" style={{ position: 'absolute', top: 9, right: 9 }} />}
      <div className="cap"><div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.caption || m.name}</div><div className="row between mute2"><span>{fmtDate(m.takenAt)}</span><span>{s.projects.find(p => p.id === m.projectId)?.short}</span></div></div>
    </div>
  )

  return (
    <div onDragOver={e => { e.preventDefault(); setDragOn(true) }} onDragLeave={() => setDragOn(false)} onDrop={e => { e.preventDefault(); setDragOn(false); uploadFiles(e.dataTransfer.files, pid !== 'all' ? { projectId: pid } : {}) }}>
      <div className="page-head">
        <div><div className="eyebrow">Asset hoard</div><div className="h1" style={{ marginTop: 6 }}>Галерея прогресса</div></div>
        <div className="row wrap">
          <Seg value={view} onChange={v => { setView(v); setPick([]) }} options={[['grid', 'Сетка'], ['timeline', 'Хронология'], ['compare', <span className="row" style={{ gap: 5 }}><Columns2 size={13} />Сравнить</span>]]} />
          <button className="btn" disabled={!list.length} onClick={() => setCinema(true)}><Play size={14} />Кинотеатр</button>
          <label className="btn gold"><Upload size={15} />Загрузить<input type="file" multiple accept="image/*,video/*" hidden onChange={e => uploadFiles(e.target.files!, pid !== 'all' ? { projectId: pid } : {})} /></label>
        </div>
      </div>
      <div className="row wrap" style={{ marginBottom: 16, gap: 6 }}>
        <span className={`pick${pid === 'all' ? ' on' : ''}`} onClick={() => setPid('all')}>Все · {visible.length}</span>
        {s.projects.map(p => { const n = visible.filter(m => m.projectId === p.id).length; return n ? <span key={p.id} className={`pick${pid === p.id ? ' on' : ''}`} onClick={() => setPid(p.id)}>{p.short} · {n}</span> : null })}
        <span style={{ width: 14 }} />
        <span className={`pick${tag === '★' ? ' on' : ''}`} onClick={() => setTag(tag === '★' ? 'all' : '★')}>★ избранное</span>
        {tags.map(t => <span key={t} className={`pick${tag === t ? ' on' : ''}`} onClick={() => setTag(tag === t ? 'all' : t)}>#{t}</span>)}
      </div>

      {view === 'compare' && (
        <div className="panel" style={{ marginBottom: 16 }}>
          {A && B ? <><Compare a={A.id} b={B.id} /><div className="row between mute" style={{ marginTop: 10, fontSize: 13 }}><span>{A.caption || A.name} · {fmtDate(A.takenAt)}</span><span className="gold">{Math.round((+parseDay(B.takenAt) - +parseDay(A.takenAt)) / 864e5)} дн. разницы</span><span>{B.caption || B.name} · {fmtDate(B.takenAt)}</span></div></>
            : <div className="empty">Выбери два изображения ниже — старое и новое. Тяни ползунок, чтобы увидеть разницу.</div>}
        </div>
      )}

      {!visible.length ? (
        <label className={`drop-zone${dragOn ? ' on' : ''}`} style={{ display: 'block', padding: 60 }}>
          <Upload size={34} /><div className="h3" style={{ marginTop: 10 }}>Перетащи сюда скриншоты и видео</div>
          <div style={{ marginTop: 6 }}>или нажми, или просто вставь скрин из буфера — <span className="kbd">Ctrl V</span></div>
          <div className="mute2" style={{ marginTop: 12, fontSize: 12.5 }}>Первые концепты, модели Blender, старые и новые VFX, интерфейсы, локации, записи тестов</div>
          <input type="file" multiple accept="image/*,video/*" hidden onChange={e => uploadFiles(e.target.files!)} />
        </label>
      ) : view === 'timeline' ? (
        months.map(mk => (
          <div key={mk} style={{ marginBottom: 26 }}>
            <div className="row" style={{ gap: 10, marginBottom: 12 }}><span className="h2" style={{ fontSize: 14 }}>{monthName(+mk.slice(5) - 1)} {mk.slice(0, 4)}</span><span className="mute2" style={{ fontSize: 12 }}>{sorted.filter(m => m.takenAt.startsWith(mk)).length}</span><div className="grow sep" style={{ margin: 0 }} /></div>
            <div className="masonry">{sorted.filter(m => m.takenAt.startsWith(mk)).map(m => <Card key={m.id} m={m} />)}</div>
          </div>
        ))
      ) : (
        <div className="masonry">{sorted.map(m => <Card key={m.id} m={m} />)}</div>
      )}
      {!list.length && visible.length > 0 && <Empty title="По фильтру пусто" />}

      {cur && view !== 'compare' && <Lightbox m={cur} onClose={() => setOpen(undefined)} onNav={dir => { const i = sorted.indexOf(cur); setOpen(sorted[(i + dir + sorted.length) % sorted.length].id) }} />}
      {cinema && <Cinema list={list.slice().sort((a, b) => a.takenAt.localeCompare(b.takenAt))} onClose={() => setCinema(false)} />}
    </div>
  )
}
