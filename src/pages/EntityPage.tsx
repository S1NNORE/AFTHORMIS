import { useState } from 'react'
import { ArrowLeft, Plus, Trash2, Star, X } from 'lucide-react'
import { useStore } from '../store'
import { Ring, Chk, TaskRow, Modal, Empty, Thumb, Seg, useBlobUrl } from '../components/ui'
import { ImagePick } from '../components/ImagePick'
import { entityProgress } from '../derived'
import { fmtDate, uid, dayKey, cleanTitle, guessCategory } from '../util'
import type { Entity } from '../types'

const DEFAULT_CHAR = ['Модель', 'Текстуры', 'Приёмы в конфиге', 'Анимации', 'Формы', 'VFX', 'SFX / озвучка', 'Баланс', 'Тест в команде']
const DEFAULT_SYS = ['Дизайн', 'Реализация', 'UI', 'Тест']

export function EntityForm({ projectId, kind, onClose }: { projectId: string; kind: Entity['kind']; onClose: () => void }) {
  const s = useStore()
  const [name, setName] = useState('')
  const [group, setGroup] = useState('')
  const [k, setK] = useState(kind)
  const [items, setItems] = useState((kind === 'character' ? DEFAULT_CHAR : DEFAULT_SYS).join('\n'))
  const groups = [...new Set(s.entities.filter(e => e.projectId === projectId && e.group).map(e => e.group!))]
  const save = () => {
    if (!name.trim()) return
    const e = s.addEntity({ projectId, name: name.trim(), group: group || undefined, kind: k, checklist: items.split('\n').map(t => t.trim()).filter(Boolean).map(text => ({ id: uid(), text, done: false })) })
    onClose(); s.go('entity', { id: e.id })
  }
  return (
    <Modal title="Новый элемент" onClose={onClose} foot={<button className="btn gold" onClick={save}>Создать</button>}>
      <div className="col" style={{ gap: 12 }}>
        <Seg value={k} onChange={v => { setK(v); setItems((v === 'character' ? DEFAULT_CHAR : DEFAULT_SYS).join('\n')) }} options={[['character', 'Персонаж'], ['system', 'Система'], ['location', 'Локация'], ['feature', 'Фича']]} />
        <label className="field"><span>Название</span><input className="input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Кайто" /></label>
        <label className="field"><span>Группа / вселенная</span><input className="input" list="egroups" value={group} onChange={e => setGroup(e.target.value)} /><datalist id="egroups">{groups.map(g => <option key={g} value={g} />)}</datalist></label>
        <label className="field"><span>Чек-лист (по строке)</span><textarea className="textarea" rows={6} value={items} onChange={e => setItems(e.target.value)} /></label>
      </div>
    </Modal>
  )
}

export default function EntityPage() {
  const s = useStore()
  const e = s.entities.find(x => x.id === s.params.id)
  const [item, setItem] = useState('')
  if (!e) return <Empty title="Не найдено" />
  const p = s.projects.find(x => x.id === e.projectId)!
  const v = entityProgress(e)
  const banner = useBlobUrl(e.banner)
  const tasks = s.tasks.filter(t => t.entityId === e.id)
  const media = s.media.filter(m => m.entityId === e.id)
  const journal = s.journal.filter(j => j.linkedEntityIds.includes(e.id))

  type Ev = { at: number; text: string; kind: string; go?: () => void; media?: string }
  const timeline: Ev[] = [
    { at: e.createdAt, text: 'Добавлен в хаб', kind: 'start' },
    ...e.checklist.filter(c => c.doneAt).map(c => ({ at: c.doneAt!, text: `${c.text} — готово`, kind: 'check' })),
    ...tasks.flatMap(t => t.history.filter(h => h.text !== 'Импортировано из Obsidian').map(h => ({ at: h.at, text: `${t.title}: ${h.text}`, kind: 'task', go: () => s.go('task', { id: t.id }) }))),
    ...journal.map(j => ({ at: +new Date(j.date + 'T12:00'), text: j.done.split('\n').find(l => l.toLowerCase().includes(e.name.toLowerCase().slice(0, 4))) || j.done.split('\n')[0], kind: 'journal', go: () => s.go('journal', { date: j.date }) })),
    ...media.map(m => ({ at: +new Date(m.takenAt + 'T12:00'), text: m.caption || m.name, kind: 'media', media: m.id, go: () => s.go('gallery', { open: m.id }) })),
  ].sort((a, b) => b.at - a.at)

  const addItem = () => {
    if (!item.trim()) return
    s.updateEntity(e.id, { checklist: [...e.checklist, { id: uid(), text: item.trim(), done: false }] })
    setItem('')
  }

  return (
    <>
      <button className="btn ghost sm" onClick={() => s.go('project', { id: p.id, tab: e.kind === 'character' ? 'roster' : 'systems' })} style={{ marginBottom: 10 }}><ArrowLeft size={14} />{p.short}</button>
      <div className="panel gothic" style={{ padding: 24, overflow: 'hidden', background: banner ? `linear-gradient(90deg, var(--bg) 15%, color-mix(in srgb, var(--bg) 40%, transparent)), url(${banner}) center/cover` : `radial-gradient(700px 240px at 0 0, ${p.color}1f, transparent 70%), linear-gradient(180deg, var(--panel-a), var(--panel-b))` }}>
        <div className="row" style={{ position: 'absolute', top: 12, right: 14, gap: 6, zIndex: 2 }}>
          <ImagePick small value={e.cover} label="Иконка" onChange={id => s.updateEntity(e.id, { cover: id })}>Иконка</ImagePick>
          <ImagePick small value={e.banner} label="Фон" onChange={id => s.updateEntity(e.id, { banner: id })}>Фон</ImagePick>
        </div>
        <div className="row wrap" style={{ gap: 22 }}>
          <Ring v={v} size={120} stroke={9} color={v === 100 ? 'var(--gold)' : p.color}>
            {e.cover || media[0] ? <div style={{ width: 96, height: 96, borderRadius: '50%', overflow: 'hidden' }}><Thumb id={e.cover || media.find(m => m.type === 'image')?.id || media[0].id} style={{ width: 96, height: 96, objectFit: 'cover' }} /></div> : <div className="stat-num">{v}<small>%</small></div>}
          </Ring>
          <div className="grow">
            <div className="eyebrow">{e.group || p.name} · {{ character: 'Персонаж', system: 'Система', location: 'Локация', feature: 'Фича' }[e.kind]}</div>
            <div className="row" style={{ gap: 10, marginTop: 4 }}>
              <input className="h1" value={e.name} onChange={x => s.updateEntity(e.id, { name: x.target.value })} style={{ background: 'none', border: 0, outline: 'none', width: '100%', maxWidth: 420 }} />
              <button className="btn ghost icon" onClick={() => s.updateEntity(e.id, { starred: !e.starred })}><Star size={17} fill={e.starred ? 'var(--gold)' : 'none'} color="var(--gold)" /></button>
            </div>
            <textarea className="textarea" style={{ marginTop: 8, minHeight: 50, background: 'rgba(0,0,0,.18)' }} value={e.note || ''} placeholder="Заметки: суть персонажа, приёмы, идеи…" onChange={x => s.updateEntity(e.id, { note: x.target.value })} />
          </div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.2fr)', marginTop: 16 }}>
        <div className="col" style={{ gap: 16 }}>
          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Готовность</div><span className="mono gold">{e.checklist.filter(c => c.done).length}/{e.checklist.length}</span></div>
            <div className="col" style={{ gap: 4 }}>
              {e.checklist.map(c => (
                <div key={c.id} className="row" style={{ gap: 10, padding: '7px 8px', borderRadius: 8, background: c.done ? 'rgba(212,175,55,.05)' : 'transparent' }}>
                  <Chk on={c.done} onClick={() => s.toggleEntityItem(e.id, c.id)} />
                  <span className="grow" style={{ fontWeight: 600, color: c.done ? 'var(--text)' : 'var(--mute)' }}>{c.text}</span>
                  {c.doneAt && <span className="mute2" style={{ fontSize: 11 }}>{fmtDate(c.doneAt)}</span>}
                  {!c.done && <button className="btn ghost sm" title="Создать задачу" onClick={() => s.addTask({ projectId: p.id, entityId: e.id, title: `${e.name}: ${c.text}`, category: guessCategory(c.text) || 'Characters' })}><Plus size={12} />задача</button>}
                  <button className="btn ghost icon sm" onClick={() => s.updateEntity(e.id, { checklist: e.checklist.filter(x => x.id !== c.id) })}><X size={12} /></button>
                </div>
              ))}
            </div>
            <div className="row" style={{ marginTop: 10 }}><input className="input" placeholder="Новый пункт" value={item} onChange={x => setItem(x.target.value)} onKeyDown={x => x.key === 'Enter' && addItem()} /><button className="btn" onClick={addItem}><Plus size={14} /></button></div>
          </div>
          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Задачи</div><button className="btn sm" onClick={() => { const t = s.addTask({ projectId: p.id, entityId: e.id, title: `${e.name}: новая задача`, category: e.kind === 'character' ? 'Characters' : 'Gameplay' }); s.go('task', { id: t.id }) }}><Plus size={13} /></button></div>
            <div className="col" style={{ gap: 7 }}>{tasks.sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0)).map(t => <TaskRow key={t.id} t={t} showProject={false} />)}</div>
            {!tasks.length && <div className="mute2" style={{ fontSize: 13 }}>Нет связанных задач</div>}
          </div>
          <button className="btn danger" style={{ alignSelf: 'flex-start' }} onClick={() => { if (confirm(`Удалить «${e.name}»?`)) { s.deleteEntity(e.id); s.go('project', { id: p.id }) } }}><Trash2 size={14} />Удалить</button>
        </div>

        <div className="panel">
          <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>История разработки</div><span className="mute2" style={{ fontSize: 12 }}>{timeline.length} событий</span></div>
          <div style={{ position: 'relative', paddingLeft: 22 }}>
            <div style={{ position: 'absolute', left: 6, top: 6, bottom: 6, width: 1, background: 'linear-gradient(var(--gold), var(--line))' }} />
            {timeline.map((ev, i) => (
              <div key={i} style={{ position: 'relative', paddingBottom: 16, cursor: ev.go ? 'pointer' : 'default' }} onClick={ev.go}>
                <span style={{ position: 'absolute', left: -20, top: 5, width: 9, height: 9, transform: 'rotate(45deg)', background: ev.kind === 'check' ? 'var(--gold)' : ev.kind === 'media' ? 'var(--info)' : ev.kind === 'journal' ? 'var(--violet)' : 'var(--line2)' }} />
                <div className="mute2" style={{ fontSize: 11 }}>{fmtDate(ev.at)}{dayKey(ev.at) === dayKey() ? ' · сегодня' : ''}</div>
                <div style={{ fontSize: 13.5 }}>{cleanTitle(ev.text || '')}</div>
                {ev.media && <div style={{ width: 220, marginTop: 6, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}><Thumb id={ev.media} style={{ width: '100%', display: 'block' }} /></div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
