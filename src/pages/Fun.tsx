import { useMemo, useState } from 'react'
import { Plus, Star, Heart, Trash2, ArrowLeft, Send, Clock, RotateCcw, Lightbulb, PenLine, Play, Check, Pause, X, Search } from 'lucide-react'
import { useStore } from '../store'
import { Modal, Seg, Empty, Thumb, useBlobUrl, Bar, Ring } from '../components/ui'
import { Icon } from '../components/icons'
import { ImagePick } from '../components/ImagePick'
import type { Title, TitleKind, TitleStatus, Vibe, TitleProgress } from '../types'
import { uid, fmtDate, dayKey, ago, guessProject } from '../util'
import { rgba } from '../theme'
import { AiChat } from '../components/AiChat'

export const KIND: Record<TitleKind, { label: string; plural: string; icon: string; fields: (keyof TitleProgress)[]; verb: string }> = {
  game: { label: 'Игра', plural: 'Игры', icon: 'Gamepad2', fields: ['mission', 'chapter', 'percent'], verb: 'Пройдено' },
  anime: { label: 'Аниме', plural: 'Аниме', icon: 'Sparkles', fields: ['season', 'episode', 'arc', 'time'], verb: 'Просмотрено' },
  series: { label: 'Сериал', plural: 'Сериалы', icon: 'Film', fields: ['season', 'episode', 'time'], verb: 'Просмотрено' },
  film: { label: 'Фильм', plural: 'Фильмы', icon: 'Clapperboard', fields: ['time'], verb: 'Просмотрено' },
  manga: { label: 'Манга', plural: 'Манга', icon: 'BookOpen', fields: ['chapter', 'arc', 'page'], verb: 'Прочитано' },
  book: { label: 'Книга', plural: 'Книги', icon: 'BookMarked', fields: ['chapter', 'page', 'percent'], verb: 'Прочитано' },
  other: { label: 'Другое', plural: 'Другое', icon: 'Star', fields: ['note'], verb: 'Завершено' },
}
const FIELD_LABEL: Record<keyof TitleProgress, string> = { season: 'Сезон', episode: 'Серия', arc: 'Арка', chapter: 'Глава', page: 'Страница', time: 'Время (ч:мм)', mission: 'Миссия / задание', percent: 'Прогресс, %', note: 'Где остановился' }

export const VIBES: Record<Vibe, { label: string; color: string; emoji: string }> = {
  cinema: { label: 'Синема', color: '#FFD166', emoji: '🎬' },
  peak: { label: 'Пик', color: '#FF4D6D', emoji: '🔥' },
  great: { label: 'Отлично', color: '#5FD3A3', emoji: '✨' },
  good: { label: 'Хорошо', color: '#4FA8FF', emoji: '👍' },
  patience: { label: 'Терпение', color: '#FF9F43', emoji: '🫠' },
  trash: { label: 'Фигня', color: '#8A8FA8', emoji: '🗑️' },
}
export const STATUS: Record<TitleStatus, { label: string; icon: any; color: string }> = {
  active: { label: 'Сейчас', icon: Play, color: '#5FD3A3' },
  planned: { label: 'В планах', icon: Clock, color: '#4FA8FF' },
  paused: { label: 'Пауза', icon: Pause, color: '#FF9F43' },
  completed: { label: 'Завершено', icon: Check, color: '#D4AF37' },
  dropped: { label: 'Брошено', icon: X, color: '#8A8FA8' },
}

export function progressText(t: Title) {
  const p = t.progress
  const parts: string[] = []
  if (p.season) parts.push(`S${p.season}`)
  if (p.episode) parts.push(`E${p.episode}${t.totalEpisodes ? `/${t.totalEpisodes}` : ''}`)
  if (p.arc) parts.push(`арка «${p.arc}»`)
  if (p.chapter) parts.push(`гл. ${p.chapter}`)
  if (p.page) parts.push(`стр. ${p.page}`)
  if (p.mission) parts.push(p.mission)
  if (p.time) parts.push(p.time)
  if (p.percent != null) parts.push(`${p.percent}%`)
  if (p.note) parts.push(p.note)
  return parts.join(' · ')
}
const pct = (t: Title) => t.status === 'completed' ? 100 : t.progress.percent ?? (t.totalEpisodes && t.progress.episode ? Math.min(100, (+t.progress.episode / t.totalEpisodes) * 100) : undefined)
export const fmtMin = (m: number) => m >= 60 ? `${(m / 60).toFixed(m >= 600 ? 0 : 1)} ч` : `${m} мин`

function Stars({ v, onChange, size = 18 }: { v?: number; onChange?: (n: number) => void; size?: number }) {
  return <div className="row" style={{ gap: 1 }}>{Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
    <Star key={n} size={size} style={{ cursor: onChange ? 'pointer' : 'default' }} fill={(v || 0) >= n ? 'var(--pc, var(--gold))' : 'none'} color="var(--pc, var(--gold))" onClick={() => onChange?.(v === n ? 0 : n)} />
  ))}</div>
}

export function VibePick({ value, onChange }: { value?: Vibe; onChange: (v?: Vibe) => void }) {
  return <div className="row wrap" style={{ gap: 6 }}>{(Object.keys(VIBES) as Vibe[]).map(k => {
    const v = VIBES[k]; const on = value === k
    return <button key={k} className={`vibe${on ? ' on' : ''}`} style={{ color: v.color, borderColor: v.color + '66', background: on ? v.color : 'transparent', boxShadow: on ? `0 0 16px ${v.color}66` : 'none' }} onClick={() => onChange(on ? undefined : k)}>{v.emoji} {v.label}</button>
  })}</div>
}

function TierBadge({ id }: { id: string }) {
  const tiers = useStore(s => s.settings.tiers) || DEFAULT_TIERS
  const tr = tiers.find(x => x.id === id)
  if (!tr) return null
  return <span style={{ position: 'absolute', bottom: 8, left: 6, background: tr.color, color: '#0A0A0A', font: '700 12px var(--head)', padding: '1px 7px', borderRadius: 5 }}>{tr.label}</span>
}

function Poster({ t }: { t: Title }) {
  const s = useStore()
  const p = pct(t)
  return (
    <div className="poster" style={{ ['--pc' as any]: t.color || 'var(--gold)' }} onClick={() => s.go('title', { id: t.id })}>
      <div className="art">
        {t.cover ? <Thumb id={t.cover} /> : <div className="ph"><div><Icon name={KIND[t.kind].icon} size={26} style={{ opacity: .6, marginBottom: 8 }} /><div>{t.name}</div></div></div>}
        {t.rating ? <span className="badge-r">{t.rating}</span> : null}
        {t.tier && <TierBadge id={t.tier} />}
        {t.vibe && <span style={{ position: 'absolute', top: 6, left: 6, fontSize: 15 }} title={VIBES[t.vibe].label}>{VIBES[t.vibe].emoji}</span>}
        <div className="quick">
          {t.status !== 'active' && <button title="Начать" onClick={e => { e.stopPropagation(); s.updateTitle(t.id, { status: 'active', startedAt: t.startedAt || dayKey() }) }}>▶</button>}
          <button title="В избранное" onClick={e => { e.stopPropagation(); s.updateTitle(t.id, { favorite: !t.favorite }) }}>{t.favorite ? '♥' : '♡'}</button>
          {t.status !== 'completed' && <button title="Завершено" onClick={e => { e.stopPropagation(); s.updateTitle(t.id, { status: 'completed', finishedAt: dayKey(), timesCompleted: t.timesCompleted + 1 }) }}>✓</button>}
        </div>
        {p != null && t.status === 'active' && <div className="prog"><i style={{ width: p + '%' }} /></div>}
      </div>
      <div className="meta">
        <div className="t">{t.name}</div>
        <div className="mute2" style={{ fontSize: 11.5, marginTop: 2 }}>{KIND[t.kind].label}{t.year ? ` · ${t.year}` : ''}{t.status === 'active' && progressText(t) ? ` · ${progressText(t)}` : ''}</div>
      </div>
    </div>
  )
}

export function TitleForm({ init, onClose }: { init?: Partial<Title>; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<Partial<Title>>({ kind: 'anime', status: 'planned', ...init })
  const save = () => {
    if (!f.name?.trim()) return
    if (f.id) s.updateTitle(f.id, f)
    else { const t = s.addTitle(f as any); onClose(); s.go('title', { id: t.id }); return }
    onClose()
  }
  return (
    <Modal title={f.id ? 'Изменить' : 'Добавить в библиотеку'} onClose={onClose} foot={<button className="btn gold" onClick={save}>Сохранить</button>}>
      <div className="row" style={{ gap: 18, alignItems: 'flex-start' }}>
        <div style={{ width: 130, flex: 'none' }}>
          <div className="poster" style={{ pointerEvents: 'none' }}><div className="art">{f.cover ? <Thumb id={f.cover} /> : <div className="ph"><Icon name={KIND[f.kind!].icon} size={28} /></div>}</div></div>
          <div style={{ marginTop: 8 }}><ImagePick small value={f.cover} onChange={(id, color) => setF({ ...f, cover: id, color: color || f.color })}>Обложка</ImagePick></div>
        </div>
        <div className="col grow" style={{ gap: 12 }}>
          <input className="input" autoFocus style={{ fontSize: 17, fontWeight: 700 }} placeholder="Название" value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} />
          <div className="row wrap" style={{ gap: 6 }}>{(Object.keys(KIND) as TitleKind[]).map(k => <span key={k} className={`pick${f.kind === k ? ' on' : ''}`} onClick={() => setF({ ...f, kind: k })}><Icon name={KIND[k].icon} size={11} style={{ marginRight: 4, verticalAlign: -1 }} />{KIND[k].label}</span>)}</div>
          <div className="grid g3">
            <label className="field"><span>Год</span><input className="input" value={f.year || ''} onChange={e => setF({ ...f, year: e.target.value })} /></label>
            <label className="field"><span>{f.kind === 'game' ? 'Разработчик' : f.kind === 'book' || f.kind === 'manga' ? 'Автор' : 'Студия'}</span><input className="input" value={f.creator || ''} onChange={e => setF({ ...f, creator: e.target.value })} /></label>
            <label className="field"><span>{f.kind === 'game' ? 'Платформа' : 'Всего серий'}</span>{f.kind === 'game' ? <input className="input" value={f.platform || ''} onChange={e => setF({ ...f, platform: e.target.value })} placeholder="PC, PS5" /> : <input type="number" className="input" value={f.totalEpisodes || ''} onChange={e => setF({ ...f, totalEpisodes: +e.target.value || undefined })} />}</label>
          </div>
          <Seg value={f.status!} onChange={v => setF({ ...f, status: v })} options={(Object.keys(STATUS) as TitleStatus[]).map(k => [k, STATUS[k].label])} />
          <label className="field"><span>Теги через запятую</span><input className="input" value={(f.tags || []).join(', ')} onChange={e => setF({ ...f, tags: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} placeholder="сёнэн, соулслайк, кооп" /></label>
        </div>
      </div>
    </Modal>
  )
}

/* ---------------- Страница тайтла ---------------- */
export function TitlePage() {
  const s = useStore()
  const t = s.titles.find(x => x.id === s.params.id)
  const [edit, setEdit] = useState(false)
  const [entry, setEntry] = useState({ text: '', minutes: '', vibe: undefined as Vibe | undefined })
  const [idea, setIdea] = useState('')
  const cover = useBlobUrl(t?.banner || t?.cover)
  if (!t) return <Empty title="Не найдено" />
  const k = KIND[t.kind]
  const up = (p: Partial<Title>) => s.updateTitle(t.id, p)
  const pc = t.color || 'var(--gold)'
  const setProg = (f: keyof TitleProgress, v: string) => up({ progress: { ...t.progress, [f]: f === 'percent' ? (v === '' ? undefined : Math.max(0, Math.min(100, +v))) : v || undefined } })
  const addEntry = () => {
    if (!entry.text.trim() && !entry.minutes && !entry.vibe) return
    const min = +entry.minutes || 0
    up({ log: [{ id: uid(), at: Date.now(), text: entry.text.trim(), vibe: entry.vibe, minutes: min || undefined, progress: progressText(t) || undefined }, ...t.log], minutesSpent: t.minutesSpent + min, vibe: entry.vibe || t.vibe })
    setEntry({ text: '', minutes: '', vibe: undefined })
  }
  const addIdea = () => { if (!idea.trim()) return; up({ ideas: [{ id: uid(), at: Date.now(), text: idea.trim() }, ...t.ideas] }); setIdea('') }

  return (
    <div style={{ ['--pc' as any]: pc }}>
      <button className="btn ghost sm" onClick={() => s.go('fun', { tab: 'library' })} style={{ marginBottom: 10 }}><ArrowLeft size={14} />Библиотека</button>
      <div className="title-hero" style={{ borderColor: t.color ? rgba(t.color, .35) : undefined }}>
        <div className="bd" style={{ backgroundImage: cover ? `url(${cover})` : `radial-gradient(circle at 70% 30%, ${t.color || '#D4AF37'}, transparent 60%)` }} />
        <div className="shade" />
        <div className="row" style={{ position: 'absolute', top: 12, right: 14, gap: 6, zIndex: 2 }}>
          <ImagePick small value={t.cover} onChange={(id, color) => up({ cover: id, color: color || t.color })}>Обложка</ImagePick>
          <ImagePick small value={t.banner} onChange={id => up({ banner: id })}>Фон</ImagePick>
          <input type="color" title="Акцентный цвет" value={t.color || '#D4AF37'} onChange={e => up({ color: e.target.value })} style={{ width: 34, height: 30, border: 0, background: 'none', cursor: 'pointer' }} />
        </div>
        <div className="in">
          <div style={{ width: 190, flex: 'none' }}><div className="poster" style={{ pointerEvents: 'none' }}><div className="art" style={{ boxShadow: `0 30px 60px -20px ${t.color || '#000'}` }}>{t.cover ? <Thumb id={t.cover} full /> : <div className="ph"><Icon name={k.icon} size={36} /></div>}</div></div></div>
          <div className="grow" style={{ minWidth: 260 }}>
            <div className="eyebrow" style={{ color: pc }}>{k.label}{t.year ? ` · ${t.year}` : ''}{t.creator ? ` · ${t.creator}` : ''}{t.platform ? ` · ${t.platform}` : ''}</div>
            <div className="h1" style={{ fontSize: 'clamp(26px,4vw,42px)', marginTop: 6 }}>{t.name}</div>
            <div className="row wrap" style={{ gap: 8, marginTop: 14 }}>
              {(Object.keys(STATUS) as TitleStatus[]).map(st => { const S = STATUS[st]; return <button key={st} className="btn sm" style={t.status === st ? { background: rgba(S.color, .2), borderColor: S.color, color: S.color } : undefined} onClick={() => up({ status: st, ...(st === 'active' && !t.startedAt ? { startedAt: dayKey() } : {}), ...(st === 'completed' && t.status !== 'completed' ? { finishedAt: dayKey(), timesCompleted: t.timesCompleted + 1 } : {}) })}><S.icon size={13} />{S.label}</button> })}
            </div>
            <div className="row wrap" style={{ gap: 22, marginTop: 18 }}>
              <div><div className="eyebrow">Оценка</div><div style={{ marginTop: 6 }}><Stars v={t.rating} onChange={n => up({ rating: n || undefined })} /></div></div>
              <div><div className="eyebrow">{t.kind === 'game' ? 'Наиграно' : 'Потрачено'}</div><div style={{ font: '700 22px var(--head)', marginTop: 2 }}>{fmtMin(t.minutesSpent)}</div></div>
              <div><div className="eyebrow">{k.verb}</div><div className="row" style={{ gap: 6, marginTop: 2 }}><b style={{ font: '700 22px var(--head)' }}>{t.timesCompleted}×</b><button className="btn ghost icon sm" title="Ещё раз" onClick={() => up({ timesCompleted: t.timesCompleted + 1, finishedAt: dayKey(), status: 'completed' })}><RotateCcw size={13} /></button></div></div>
              <div><div className="eyebrow">Тир</div><div className="row" style={{ gap: 3, marginTop: 4 }}>{(s.settings.tiers || DEFAULT_TIERS).map(tr => <button key={tr.id} className="btn sm" style={{ minWidth: 30, padding: '3px 8px', ...(t.tier === tr.id ? { background: tr.color, color: '#0A0A0A', borderColor: tr.color } : { color: tr.color }) }} onClick={() => up({ tier: t.tier === tr.id ? undefined : tr.id })}>{tr.label}</button>)}</div></div>
              <button className="btn ghost sm" onClick={() => up({ favorite: !t.favorite })}><Heart size={15} fill={t.favorite ? 'var(--pc)' : 'none'} color="var(--pc)" />{t.favorite ? 'Любимое' : 'В любимое'}</button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)', marginTop: 16 }}>
        <div className="col" style={{ gap: 16 }}>
          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Как идёт сейчас</div>{t.vibe && <span style={{ color: VIBES[t.vibe].color, fontWeight: 800 }}>{VIBES[t.vibe].emoji} {VIBES[t.vibe].label}</span>}</div>
            <VibePick value={t.vibe} onChange={v => up({ vibe: v })} />
            <div className="eyebrow" style={{ margin: '18px 0 8px' }}>Где остановился</div>
            <div className="grid g3" style={{ gap: 10 }}>
              {[...k.fields, 'note' as const].filter((x, i, a) => a.indexOf(x) === i).map(f => (
                <label key={f} className="field" style={f === 'note' ? { gridColumn: '1 / -1' } : undefined}><span>{FIELD_LABEL[f]}</span>
                  <input className="input" type={f === 'percent' ? 'number' : 'text'} value={(t.progress[f] as any) ?? ''} placeholder={f === 'time' ? '1:24' : f === 'note' ? 'босс второй локации, сцена в поезде…' : ''} onChange={e => setProg(f, e.target.value)} /></label>
              ))}
            </div>
            {pct(t) != null && <Bar v={pct(t)!} color={t.color} style={{ marginTop: 14 }} />}
          </div>

          <div className="panel">
            <div className="panel-head"><div className="h2 row" style={{ fontSize: 13, gap: 7 }}><PenLine size={14} />Полный отзыв</div><span className="mute2" style={{ fontSize: 12 }}>{t.review.split(/\s+/).filter(Boolean).length} слов</span></div>
            <textarea className="textarea" rows={7} value={t.review} placeholder="Что зацепило, что нет, сцены, которые останутся с тобой. Сюжет, геймплей, музыка, рисовка…" onChange={e => up({ review: e.target.value })} />
          </div>

          <div className="panel">
            <div className="panel-head"><div className="h2 row" style={{ fontSize: 13, gap: 7 }}><Lightbulb size={14} />Идеи и мысли</div><span className="mute2" style={{ fontSize: 12 }}>в свои игры — одной кнопкой</span></div>
            <div className="row"><input className="input" placeholder="Механика, приём, подача сюжета, которую можно забрать к себе…" value={idea} onChange={e => setIdea(e.target.value)} onKeyDown={e => e.key === 'Enter' && addIdea()} /><button className="btn gold" onClick={addIdea}><Plus size={15} /></button></div>
            <div className="col" style={{ gap: 6, marginTop: 10 }}>
              {t.ideas.map(i => (
                <div key={i.id} className="task" style={{ cursor: 'default', alignItems: 'center' }}>
                  <Lightbulb size={14} color="var(--pc)" />
                  <span className="grow">{i.text}</span>
                  <span className="mute2" style={{ fontSize: 11 }}>{fmtDate(i.at)}</span>
                  {i.sent ? <span className="tag" style={{ color: 'var(--ok)' }}>во входящих</span> : <button className="btn sm" title="Отправить во входящие хаба" onClick={() => { s.addNote({ text: `Идея из «${t.name}»: ${i.text}`, kind: 'idea', projectId: guessProject(i.text, s.projects, s.entities)?.id }); up({ ideas: t.ideas.map(x => x.id === i.id ? { ...x, sent: true } : x) }); s.toast({ title: 'Идея отправлена во входящие', icon: 'Lightbulb' }) }}><Send size={12} />в проекты</button>}
                  <button className="btn ghost icon sm" onClick={() => up({ ideas: t.ideas.filter(x => x.id !== i.id) })}><X size={12} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="col" style={{ gap: 16 }}>
          <div className="panel">
            <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Записать сессию</div>
            <textarea className="textarea" rows={3} value={entry.text} placeholder={t.kind === 'game' ? 'Победил босса, открыл новую локацию…' : 'Что было в этих сериях / главах, впечатления'} onChange={e => setEntry({ ...entry, text: e.target.value })} />
            <div className="row" style={{ marginTop: 8 }}>
              <input type="number" className="input" style={{ width: 130 }} placeholder="минут" value={entry.minutes} onChange={e => setEntry({ ...entry, minutes: e.target.value })} />
              {[30, 60, 120].map(m => <button key={m} className="btn sm" onClick={() => setEntry({ ...entry, minutes: String((+entry.minutes || 0) + m) })}>+{m >= 60 ? m / 60 + 'ч' : m + 'м'}</button>)}
            </div>
            <div style={{ marginTop: 10 }}><VibePick value={entry.vibe} onChange={v => setEntry({ ...entry, vibe: v })} /></div>
            <button className="btn gold" style={{ width: '100%', marginTop: 12 }} onClick={addEntry}><Plus size={14} />В дневник просмотра</button>
          </div>

          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Дневник</div><span className="mute2" style={{ fontSize: 12 }}>{t.log.length} записей</span></div>
            <div style={{ position: 'relative', paddingLeft: 20 }}>
              <div style={{ position: 'absolute', left: 5, top: 4, bottom: 4, width: 1, background: `linear-gradient(${t.color || 'var(--gold)'}, var(--line))` }} />
              {t.log.map(l => (
                <div key={l.id} style={{ position: 'relative', paddingBottom: 14 }}>
                  <span style={{ position: 'absolute', left: -19, top: 5, width: 9, height: 9, transform: 'rotate(45deg)', background: l.vibe ? VIBES[l.vibe].color : 'var(--line2)' }} />
                  <div className="row between"><span className="mute2" style={{ fontSize: 11.5 }}>{fmtDate(l.at)} · {ago(l.at)}{l.minutes ? ` · ${fmtMin(l.minutes)}` : ''}</span>
                    <button className="btn ghost icon sm" onClick={() => up({ log: t.log.filter(x => x.id !== l.id), minutesSpent: Math.max(0, t.minutesSpent - (l.minutes || 0)) })}><X size={11} /></button></div>
                  {l.vibe && <span style={{ color: VIBES[l.vibe].color, fontWeight: 800, fontSize: 12 }}>{VIBES[l.vibe].emoji} {VIBES[l.vibe].label} </span>}
                  {l.progress && <span className="tag">{l.progress}</span>}
                  {l.text && <div style={{ fontSize: 13.5, marginTop: 3, whiteSpace: 'pre-wrap' }}>{l.text}</div>}
                </div>
              ))}
              {!t.log.length && <div className="mute2" style={{ fontSize: 13 }}>Записывай сессии — потом увидишь, как менялись впечатления.</div>}
            </div>
          </div>
          <div className="row">
            <button className="btn" onClick={() => setEdit(true)}><PenLine size={14} />Изменить</button>
            <button className="btn danger" onClick={() => { if (confirm(`Удалить «${t.name}» из библиотеки?`)) { s.deleteTitle(t.id); s.go('fun', { tab: 'library' }) } }}><Trash2 size={14} /></button>
          </div>
        </div>
      </div>
      {edit && <TitleForm init={t} onClose={() => setEdit(false)} />}
    </div>
  )
}

/* ---------------- Тир-лист ---------------- */
export const DEFAULT_TIERS = [
  { id: 'S', label: 'S', color: '#FF4D6D' }, { id: 'A', label: 'A', color: '#FF9F43' }, { id: 'B', label: 'B', color: '#FFD166' },
  { id: 'C', label: 'C', color: '#5FD3A3' }, { id: 'D', label: 'D', color: '#4FA8FF' }, { id: 'F', label: 'F', color: '#8A8FA8' },
]
function TierList() {
  const s = useStore()
  const tiers = s.settings.tiers || DEFAULT_TIERS
  const [kind, setKind] = useState<'all' | TitleKind>('all')
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [edit, setEdit] = useState(false)
  const list = s.titles.filter(t => kind === 'all' || t.kind === kind)
  const drop = (tier?: string) => { if (drag) s.updateTitle(drag, { tier }); setDrag(null); setOver(null) }
  const Mini = ({ t }: { t: Title }) => (
    <div draggable onDragStart={() => setDrag(t.id)} onDragEnd={() => { setDrag(null); setOver(null) }} onClick={() => s.go('title', { id: t.id })} title={t.name}
      style={{ width: 74, flex: 'none', cursor: 'grab', opacity: drag === t.id ? .4 : 1 }}>
      <div style={{ aspectRatio: '2/3', borderRadius: 7, overflow: 'hidden', background: t.color ? rgba(t.color, .25) : 'var(--panel2)', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', textAlign: 'center', fontSize: 10.5, fontWeight: 700, padding: t.cover ? 0 : 4 }}>
        {t.cover ? <Thumb id={t.cover} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : t.name}
      </div>
    </div>
  )
  return (
    <>
      <div className="row wrap" style={{ gap: 6, marginBottom: 14 }}>
        <span className={`pick${kind === 'all' ? ' on' : ''}`} onClick={() => setKind('all')}>Общий</span>
        {(Object.keys(KIND) as TitleKind[]).map(k => <span key={k} className={`pick${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{KIND[k].plural}</span>)}
        <span className="grow" /><button className="btn sm" onClick={() => setEdit(!edit)}>{edit ? 'Готово' : 'Настроить тиры'}</button>
      </div>
      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        {tiers.map((tr, i) => (
          <div key={tr.id} className="row" style={{ alignItems: 'stretch', borderBottom: '1px solid var(--line)', background: over === tr.id ? rgba(tr.color, .08) : undefined }}
            onDragOver={e => { e.preventDefault(); setOver(tr.id) }} onDragLeave={() => setOver(null)} onDrop={() => drop(tr.id)}>
            <div style={{ width: 86, flex: 'none', background: tr.color, color: '#0A0A0A', display: 'grid', placeItems: 'center', font: '700 26px var(--head)', padding: 6 }}>
              {edit ? <div className="col" style={{ gap: 4, alignItems: 'center' }}><input value={tr.label} onChange={e => s.setSettings({ tiers: tiers.map(x => x.id === tr.id ? { ...x, label: e.target.value } : x) })} style={{ width: 60, textAlign: 'center', font: '700 16px var(--head)', background: 'rgba(255,255,255,.5)', border: 0, borderRadius: 4 }} /><input type="color" value={tr.color} onChange={e => s.setSettings({ tiers: tiers.map(x => x.id === tr.id ? { ...x, color: e.target.value } : x) })} style={{ width: 40, height: 20, border: 0, background: 'none' }} />{tiers.length > 2 && <button style={{ fontSize: 10, border: 0, background: 'rgba(0,0,0,.2)', borderRadius: 4, cursor: 'pointer' }} onClick={() => s.setSettings({ tiers: tiers.filter((_, k) => k !== i) })}>удалить</button>}</div> : tr.label}
            </div>
            <div className="row wrap grow" style={{ gap: 8, padding: 10, minHeight: 112 }}>
              {list.filter(t => t.tier === tr.id).map(t => <Mini key={t.id} t={t} />)}
            </div>
          </div>
        ))}
        {edit && <button className="btn ghost" style={{ width: '100%', borderRadius: 0 }} onClick={() => s.setSettings({ tiers: [...tiers, { id: uid(), label: '?', color: '#9B7BFF' }] })}><Plus size={13} />Добавить тир</button>}
      </div>
      <div className="panel" style={{ marginTop: 14 }} onDragOver={e => { e.preventDefault(); setOver('none') }} onDrop={() => drop(undefined)}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>Без тира — перетащи в строку выше</div>
        <div className="row wrap" style={{ gap: 8, minHeight: 60 }}>{list.filter(t => !t.tier || !tiers.some(x => x.id === t.tier)).map(t => <Mini key={t.id} t={t} />)}</div>
      </div>
    </>
  )
}

/* ---------------- Раздел «Досуг» ---------------- */
export default function Fun() {
  const s = useStore()
  const tab = s.params.tab || 'now'
  const [add, setAdd] = useState<Partial<Title> | null>(null)
  const [kind, setKind] = useState<'all' | TitleKind>('all')
  const [status, setStatus] = useState<'all' | TitleStatus>('all')
  const [sort, setSort] = useState<'recent' | 'rating' | 'time' | 'name'>('recent')
  const [q, setQ] = useState('')
  const list = useMemo(() => s.titles
    .filter(t => (kind === 'all' || t.kind === kind) && (status === 'all' || t.status === status) && (!q || t.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => sort === 'rating' ? (b.rating || 0) - (a.rating || 0) : sort === 'time' ? b.minutesSpent - a.minutesSpent : sort === 'name' ? a.name.localeCompare(b.name) : Math.max(b.createdAt, b.log[0]?.at || 0) - Math.max(a.createdAt, a.log[0]?.at || 0)),
  [s.titles, kind, status, sort, q])
  const active = s.titles.filter(t => t.status === 'active')
  const planned = s.titles.filter(t => t.status === 'planned')
  const titles: Record<string, string> = { now: 'Сейчас', library: 'Библиотека', planned: 'Хочу посмотреть и пройти', tier: 'Тир-лист', thoughts: 'Отзывы и идеи', stats: 'Статистика досуга', ai: 'Поговорить о досуге' }

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Досуг · игры, аниме, кино, книги</div><div className="h1" style={{ marginTop: 6 }}>{titles[tab]}</div></div>
        <div className="row wrap">
          <Seg value={tab} onChange={v => s.go('fun', { tab: v })} options={[['now', 'Сейчас'], ['library', 'Библиотека'], ['planned', 'Хочу'], ['tier', 'Тир-лист'], ['thoughts', 'Отзывы'], ['stats', 'Стата'], ['ai', 'ИИ']]} />
          <button className="btn gold" onClick={() => setAdd({ status: tab === 'planned' ? 'planned' : tab === 'now' ? 'active' : 'planned' })}><Plus size={15} />Добавить</button>
        </div>
      </div>

      {tab === 'now' && (active.length ? (
        <div className="grid g2">
          {active.map(t => <NowCard key={t.id} t={t} />)}
        </div>
      ) : <Empty icon="Gamepad2" title="Сейчас ничего не идёт" text="Добавь игру, аниме или книгу и нажми «Сейчас»." action={<button className="btn gold" onClick={() => setAdd({ status: 'active' })}><Plus size={14} />Добавить</button>} />)}

      {tab === 'library' && (
        <>
          <div className="row wrap" style={{ marginBottom: 18, gap: 8 }}>
            <div className="search" style={{ maxWidth: 240, cursor: 'auto' }}><Search size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Найти…" value={q} onChange={e => setQ(e.target.value)} /></div>
            <span className={`pick${kind === 'all' ? ' on' : ''}`} onClick={() => setKind('all')}>Всё · {s.titles.length}</span>
            {(Object.keys(KIND) as TitleKind[]).map(k => { const n = s.titles.filter(t => t.kind === k).length; return n ? <span key={k} className={`pick${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{KIND[k].plural} · {n}</span> : null })}
            <span className="grow" />
            <select className="select" style={{ width: 'auto' }} value={status} onChange={e => setStatus(e.target.value as any)}><option value="all">Любой статус</option>{(Object.keys(STATUS) as TitleStatus[]).map(k => <option key={k} value={k}>{STATUS[k].label}</option>)}</select>
            <select className="select" style={{ width: 'auto' }} value={sort} onChange={e => setSort(e.target.value as any)}><option value="recent">Недавние</option><option value="rating">По оценке</option><option value="time">По времени</option><option value="name">По алфавиту</option></select>
          </div>
          {list.length ? <div className="posters">{list.map(t => <Poster key={t.id} t={t} />)}</div> : <Empty icon="Images" title="Библиотека пуста" text="Добавь пройденные игры, любимое аниме, книги — с оценками и отзывами." />}
        </>
      )}

      {tab === 'planned' && (planned.length ? <div className="posters">{planned.map(t => <Poster key={t.id} t={t} />)}</div> : <Empty icon="Clock" title="Список «хочу» пуст" text="Сюда — всё, что посоветовали или что давно хотелось." />)}

      {tab === 'tier' && <TierList />}
      {tab === 'ai' && <AiChat section="fun" />}
      {tab === 'thoughts' && <Thoughts />}
      {tab === 'stats' && <FunStats />}

      {add && <TitleForm init={add} onClose={() => setAdd(null)} />}
    </>
  )
}

function NowCard({ t }: { t: Title }) {
  const s = useStore()
  const bg = useBlobUrl(t.banner || t.cover)
  const p = pct(t)
  const [min, setMin] = useState('')
  return (
    <div className="panel" style={{ padding: 0, overflow: 'hidden', borderColor: t.color ? rgba(t.color, .4) : undefined, ['--pc' as any]: t.color || 'var(--gold)' }}>
      <div style={{ position: 'relative', padding: 20, display: 'flex', gap: 18, cursor: 'pointer', background: bg ? `linear-gradient(90deg, var(--bg) 30%, color-mix(in srgb, var(--bg) 50%, transparent)), url(${bg}) center/cover` : `radial-gradient(circle at 90% 0%, ${t.color || '#D4AF37'}33, transparent 60%)` }} onClick={() => s.go('title', { id: t.id })}>
        <div style={{ width: 92, flex: 'none' }}><div className="poster" style={{ pointerEvents: 'none' }}><div className="art">{t.cover ? <Thumb id={t.cover} /> : <div className="ph"><Icon name={KIND[t.kind].icon} size={22} /></div>}</div></div></div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="eyebrow" style={{ color: 'var(--pc)' }}>{KIND[t.kind].label}</div>
          <div className="h3" style={{ fontSize: 18, marginTop: 4 }}>{t.name}</div>
          <div className="mute" style={{ marginTop: 6, fontSize: 13 }}>{progressText(t) || 'Прогресс не указан'}</div>
          {t.vibe && <div style={{ marginTop: 8, color: VIBES[t.vibe].color, fontWeight: 800, fontSize: 13 }}>{VIBES[t.vibe].emoji} {VIBES[t.vibe].label}</div>}
          {p != null && <Bar v={p} color={t.color} thin style={{ marginTop: 10 }} />}
        </div>
        <Ring v={Math.min(100, (t.minutesSpent / 600) * 100)} size={64} stroke={5} color={t.color || 'var(--gold)'}><div style={{ font: '700 13px var(--head)' }}>{fmtMin(t.minutesSpent)}</div></Ring>
      </div>
      <div className="row" style={{ padding: '10px 14px', borderTop: '1px solid var(--line)', gap: 6 }}>
        <input type="number" className="input" style={{ width: 110, padding: '6px 10px' }} placeholder="+ минут" value={min} onChange={e => setMin(e.target.value)} />
        <button className="btn sm" onClick={() => { const m = +min; if (!m) return; s.updateTitle(t.id, { minutesSpent: t.minutesSpent + m, log: [{ id: uid(), at: Date.now(), text: '', minutes: m, progress: progressText(t) || undefined }, ...t.log] }); setMin('') }}><Clock size={12} />Записать</button>
        {t.kind !== 'film' && t.progress.episode && <button className="btn sm" onClick={() => s.updateTitle(t.id, { progress: { ...t.progress, episode: String((+t.progress.episode! || 0) + 1) } })}>+1 серия</button>}
        {(t.kind === 'manga' || t.kind === 'book') && <button className="btn sm" onClick={() => s.updateTitle(t.id, { progress: { ...t.progress, chapter: String((+(t.progress.chapter || 0)) + 1) } })}>+1 глава</button>}
        <span className="grow" />
        <button className="btn sm gold" onClick={() => s.updateTitle(t.id, { status: 'completed', finishedAt: dayKey(), timesCompleted: t.timesCompleted + 1 })}><Check size={12} />{KIND[t.kind].verb}</button>
      </div>
    </div>
  )
}

function Thoughts() {
  const s = useStore()
  const reviews = s.titles.filter(t => t.review.trim()).sort((a, b) => (b.rating || 0) - (a.rating || 0))
  const ideas = s.titles.flatMap(t => t.ideas.map(i => ({ ...i, t }))).sort((a, b) => b.at - a.at)
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
      <div className="col" style={{ gap: 14 }}>
        {reviews.map(t => (
          <div key={t.id} className="panel row" style={{ gap: 16, alignItems: 'flex-start', cursor: 'pointer', ['--pc' as any]: t.color || 'var(--gold)' }} onClick={() => s.go('title', { id: t.id })}>
            <div style={{ width: 70, flex: 'none' }}><div className="poster" style={{ pointerEvents: 'none' }}><div className="art">{t.cover ? <Thumb id={t.cover} /> : <div className="ph" style={{ fontSize: 10 }}>{t.name}</div>}</div></div></div>
            <div className="grow">
              <div className="row between"><b style={{ fontSize: 15 }}>{t.name}</b>{t.rating && <span className="mono" style={{ color: 'var(--pc)', fontWeight: 700 }}>{t.rating}/10</span>}</div>
              <div className="mute2" style={{ fontSize: 12 }}>{KIND[t.kind].label}{t.timesCompleted > 1 ? ` · ${t.timesCompleted} раза` : ''}{t.vibe ? ` · ${VIBES[t.vibe].emoji} ${VIBES[t.vibe].label}` : ''}</div>
              <div style={{ marginTop: 8, whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.review}</div>
            </div>
          </div>
        ))}
        {!reviews.length && <Empty icon="PenLine" title="Отзывов пока нет" />}
      </div>
      <div className="panel">
        <div className="h2 row" style={{ fontSize: 13, gap: 7, marginBottom: 12 }}><Lightbulb size={14} />Идеи, к которым пришёл</div>
        {ideas.map(i => <div key={i.id} style={{ padding: '9px 0', borderBottom: '1px solid var(--line)', cursor: 'pointer' }} onClick={() => s.go('title', { id: i.t.id })}><div style={{ fontSize: 13.5 }}>{i.text}</div><div className="mute2" style={{ fontSize: 11.5, marginTop: 2 }}>{i.t.name} · {fmtDate(i.at)}{i.sent ? ' · отправлено в проекты' : ''}</div></div>)}
        {!ideas.length && <div className="mute2" style={{ fontSize: 13 }}>Игры и аниме — топливо для своих игр. Записывай находки на странице тайтла.</div>}
      </div>
    </div>
  )
}

function FunStats() {
  const s = useStore()
  const T = s.titles
  const total = T.reduce((a, t) => a + t.minutesSpent, 0)
  const done = T.filter(t => t.status === 'completed')
  const rated = T.filter(t => t.rating)
  const avg = rated.length ? (rated.reduce((a, t) => a + t.rating!, 0) / rated.length).toFixed(1) : '—'
  const byKind = (Object.keys(KIND) as TitleKind[]).map(k => ({ k, n: T.filter(t => t.kind === k).length, m: T.filter(t => t.kind === k).reduce((a, t) => a + t.minutesSpent, 0) })).filter(x => x.n)
  const dist = Array.from({ length: 10 }, (_, i) => rated.filter(t => t.rating === i + 1).length)
  const vibes = (Object.keys(VIBES) as Vibe[]).map(v => ({ v, n: T.reduce((a, t) => a + t.log.filter(l => l.vibe === v).length + (t.vibe === v ? 1 : 0), 0) }))
  const top = T.slice().sort((a, b) => b.minutesSpent - a.minutesSpent).slice(0, 5)
  const year = String(new Date().getFullYear())
  return (
    <>
      <div className="grid g4">
        {[['Всего времени', fmtMin(total)], ['Завершено', done.length], [`Завершено в ${year}`, done.filter(t => t.finishedAt?.startsWith(year)).length], ['Средняя оценка', avg]].map(([l, v]) => (
          <div key={l as string} className="panel"><div className="eyebrow">{l}</div><div className="stat-num" style={{ marginTop: 10 }}>{v}</div></div>
        ))}
      </div>
      <div className="grid g3" style={{ marginTop: 16 }}>
        <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>По типам</div>
          {byKind.map(x => <div key={x.k} className="row" style={{ gap: 10, marginBottom: 9 }}><Icon name={KIND[x.k].icon} size={15} /><span style={{ width: 78 }}>{KIND[x.k].plural}</span><div className="grow"><Bar v={(x.m / Math.max(1, total)) * 100} thin /></div><span className="mono mute" style={{ fontSize: 11.5, width: 70, textAlign: 'right' }}>{x.n} · {fmtMin(x.m)}</span></div>)}
        </div>
        <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Распределение оценок</div>
          <div className="bars" style={{ height: 130 }}>{dist.map((n, i) => <div key={i} className="b"><i style={{ height: `${(n / Math.max(1, ...dist)) * 100}%` }} /><span className="mute2" style={{ fontSize: 10 }}>{i + 1}</span></div>)}</div>
        </div>
        <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Вайбы</div>
          {vibes.map(x => <div key={x.v} className="row" style={{ gap: 10, marginBottom: 8 }}><span style={{ width: 106, color: VIBES[x.v].color, fontWeight: 800, fontSize: 13 }}>{VIBES[x.v].emoji} {VIBES[x.v].label}</span><div className="grow"><Bar v={(x.n / Math.max(1, ...vibes.map(y => y.n))) * 100} thin color={VIBES[x.v].color} /></div><span className="mono mute2" style={{ fontSize: 11 }}>{x.n}</span></div>)}
        </div>
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Больше всего времени</div>
        {top.map((t, i) => <div key={t.id} className="lib-row" onClick={() => s.go('title', { id: t.id })}><div style={{ font: '700 22px var(--head)', color: t.color || 'var(--gold)', textAlign: 'center' }}>{i + 1}</div><div><b>{t.name}</b><div className="mute2" style={{ fontSize: 12 }}>{KIND[t.kind].label}{t.rating ? ` · ${t.rating}/10` : ''}</div></div><b>{fmtMin(t.minutesSpent)}</b></div>)}
        {!top.length && <div className="mute2">Пусто</div>}
      </div>
    </>
  )
}
