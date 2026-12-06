import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Bar, Modal, Seg, Thumb } from '../components/ui'
import { Icon, ICON_CHOICES } from '../components/icons'
import { projectProgress, projectMs, lastPlayed } from '../derived'
import { fmtHours, ago } from '../util'
import type { Project, ProjectKind } from '../types'

export const KIND_LABEL: Record<ProjectKind, string> = { game: 'Игра', content: 'Контент', study: 'Учёба', skill: 'Навык', life: 'Жизнь' }
const COLORS = ['#D4AF37', '#5FD3A3', '#9B7BFF', '#FF5C5C', '#4FA8FF', '#FF9F43', '#FF6FB5', '#7FE0FF', '#C0C7DA']

export function ProjectForm({ initial, onClose }: { initial?: Project; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<Partial<Project>>(initial || { name: '', short: '', kind: 'game', color: COLORS[0], icon: 'Gamepad2', description: '', keywords: [] })
  const [ms, setMs] = useState((initial?.milestones || []).map(m => m.title).join('\n') || 'Прототип\nКонтент\nПолировка\nТестирование\nРелиз')
  const save = () => {
    if (!f.name?.trim()) return
    const titles = ms.split('\n').map(x => x.trim()).filter(Boolean)
    const old = initial?.milestones || []
    const milestones = titles.map((title, order) => old.find(m => m.title === title) || { id: Math.random().toString(36).slice(2), title, order }).map((m, order) => ({ ...m, order }))
    const data = { ...f, short: f.short || f.name!.slice(0, 3).toUpperCase(), milestones, keywords: typeof f.keywords === 'string' ? (f.keywords as any).split(',').map((x: string) => x.trim()).filter(Boolean) : f.keywords }
    if (initial) s.updateProject(initial.id, data)
    else { const p = s.addProject(data as any); s.go('project', { id: p.id }) }
    onClose()
  }
  return (
    <Modal title={initial ? 'Проект' : 'Новый проект'} onClose={onClose} foot={<><button className="btn ghost" onClick={onClose}>Отмена</button><button className="btn gold" onClick={save}>Сохранить</button></>}>
      <div className="col" style={{ gap: 14 }}>
        <div className="grid" style={{ gridTemplateColumns: '1fr 120px', gap: 10 }}>
          <label className="field"><span>Название</span><input className="input" autoFocus value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Например: Изучение английского" /></label>
          <label className="field"><span>Короткое</span><input className="input" value={f.short} maxLength={5} onChange={e => setF({ ...f, short: e.target.value.toUpperCase() })} placeholder="ENG" /></label>
        </div>
        <label className="field"><span>Тип</span><Seg value={f.kind as ProjectKind} options={Object.entries(KIND_LABEL) as any} onChange={k => setF({ ...f, kind: k })} /></label>
        <label className="field"><span>Описание</span><textarea className="textarea" rows={2} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
        <div className="grid g2">
          <label className="field"><span>Текущая цель</span><input className="input" value={f.objective || ''} onChange={e => setF({ ...f, objective: e.target.value })} /></label>
          <label className="field"><span>Пояснение к цели</span><input className="input" value={f.objectiveNote || ''} onChange={e => setF({ ...f, objectiveNote: e.target.value })} /></label>
        </div>
        <label className="field"><span>Этапы дорожной карты (по одному в строке)</span><textarea className="textarea" rows={4} value={ms} onChange={e => setMs(e.target.value)} /></label>
        <label className="field"><span>Ключевые слова для авто-распределения заметок (через запятую)</span><input className="input" value={Array.isArray(f.keywords) ? f.keywords.join(', ') : f.keywords} onChange={e => setF({ ...f, keywords: e.target.value as any })} /></label>
        <div className="field"><span>Цвет</span><div className="row wrap">{COLORS.map(c => <span key={c} onClick={() => setF({ ...f, color: c })} style={{ width: 26, height: 26, borderRadius: 7, background: c, cursor: 'pointer', outline: f.color === c ? '2px solid #fff' : 'none', outlineOffset: 2 }} />)}</div></div>
        <div className="field"><span>Иконка</span><div className="row wrap" style={{ gap: 6 }}>{ICON_CHOICES.slice(0, 48).map(i => <span key={i} onClick={() => setF({ ...f, icon: i })} className="btn icon sm" style={f.icon === i ? { borderColor: f.color, color: f.color } : undefined}><Icon name={i} size={15} /></span>)}</div></div>
        {initial && <label className="field"><span>Статус</span><Seg value={f.status!} options={[['active', 'Активный'], ['paused', 'На паузе'], ['idea', 'Идея'], ['done', 'Завершён']]} onChange={v => setF({ ...f, status: v })} /></label>}
      </div>
    </Modal>
  )
}

export default function Projects() {
  const s = useStore()
  const d = pickData(s)
  const [add, setAdd] = useState(false)
  const [kind, setKind] = useState<'all' | ProjectKind>('all')
  const list = s.projects.filter(p => kind === 'all' || p.kind === kind)
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Библиотека</div><div className="h1" style={{ marginTop: 6 }}>Проекты и направления</div></div>
        <div className="row wrap">
          <Seg value={kind} options={[['all', 'Все'], ...Object.entries(KIND_LABEL)] as any} onChange={setKind} />
          <button className="btn gold" onClick={() => setAdd(true)}><Plus size={15} />Проект</button>
        </div>
      </div>
      <div className="lib">
        {list.map(p => {
          const v = projectProgress(d, p)
          const lp = lastPlayed(d, p.id)
          const cover = p.cover || s.media.find(m => m.projectId === p.id && m.type === 'image')?.id
          return (
            <div key={p.id} className="game-card" style={{ ['--gc' as any]: p.color }} onClick={() => s.go('project', { id: p.id })}>
              <div className="game-cover" style={{ background: `radial-gradient(circle at 30% 20%, ${p.color}40, transparent 60%), linear-gradient(135deg, #151A30, #0B0E1B)` }}>
                {cover && <Thumb id={cover} />}
                <Icon name={p.icon} size={52} color={p.color} className="ico" />
              </div>
              <div className="game-body">
                <div className="row between"><span className="game-short" style={{ color: p.color }}>{p.short}</span><span className="tag">{KIND_LABEL[p.kind]}{p.status !== 'active' ? ` · ${p.status === 'paused' ? 'пауза' : p.status === 'done' ? 'готово' : 'идея'}` : ''}</span></div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>{p.name}</div>
                <div className="mute" style={{ fontSize: 12.5, marginTop: 4, minHeight: 38, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.description}</div>
                <div className="row" style={{ gap: 10, marginTop: 12 }}><div className="grow"><Bar v={v} color={p.color} thin /></div><span className="mono" style={{ fontSize: 12, color: p.color }}>{v}%</span></div>
                <div className="row between mute2" style={{ fontSize: 11.5, marginTop: 10 }}>
                  <span>{fmtHours(projectMs(d, p.id))} в проекте</span>
                  <span>{lp ? `последний запуск ${ago(lp)}` : 'ещё не запускал'}</span>
                </div>
              </div>
            </div>
          )
        })}
        <div className="game-card" style={{ display: 'grid', placeItems: 'center', minHeight: 270, borderStyle: 'dashed' }} onClick={() => setAdd(true)}>
          <div style={{ textAlign: 'center' }} className="mute"><Plus size={30} /><div style={{ fontWeight: 700, marginTop: 6 }}>Добавить проект</div><div className="mute2" style={{ fontSize: 12 }}>игра, навык, учёба, цель по жизни</div></div>
        </div>
      </div>
      {add && <ProjectForm onClose={() => setAdd(false)} />}
    </>
  )
}
