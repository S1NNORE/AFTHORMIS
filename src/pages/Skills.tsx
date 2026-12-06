import { useState } from 'react'
import { Plus, Trophy, Trash2, Pencil } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Bar, Modal, Ring, Empty, Seg } from '../components/ui'
import { AiChat } from '../components/AiChat'
import { X } from 'lucide-react'
import { uid } from '../util'
import { Icon, ICON_CHOICES } from '../components/icons'
import { skillXp } from '../derived'
import { levelFromXp, fmtDate, dayKey, fmtHours } from '../util'
import { TASK_CATEGORIES, type Skill, type TaskCategory, type LearnItem } from '../types'

function SkillForm({ init, onClose }: { init?: Skill; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<Partial<Skill>>(init || { name: '', group: 'Разработка', icon: 'Star', color: '#D4AF37', projectIds: [], categories: [], description: '' })
  return (
    <Modal title={init ? 'Навык' : 'Новый навык'} onClose={onClose} foot={<button className="btn gold" onClick={() => { if (!f.name) return; init ? s.updateSkill(init.id, f) : s.addSkill(f as any); onClose() }}>Сохранить</button>}>
      <div className="col" style={{ gap: 12 }}>
        <div className="grid g2">
          <label className="field"><span>Название</span><input className="input" autoFocus value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Английский язык" /></label>
          <label className="field"><span>Группа</span><input className="input" value={f.group} onChange={e => setF({ ...f, group: e.target.value })} /></label>
        </div>
        <label className="field"><span>Описание</span><input className="input" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
        <div className="field"><span>Опыт за часы в проектах</span><div className="row wrap" style={{ gap: 6 }}>{s.projects.map(p => <span key={p.id} className={`pick${f.projectIds!.includes(p.id) ? ' on' : ''}`} onClick={() => setF({ ...f, projectIds: f.projectIds!.includes(p.id) ? f.projectIds!.filter(x => x !== p.id) : [...f.projectIds!, p.id] })}>{p.short}</span>)}</div></div>
        <div className="field"><span>Опыт за закрытые задачи разделов</span><div className="row wrap" style={{ gap: 6 }}>{TASK_CATEGORIES.map(c => <span key={c} className={`pick${f.categories!.includes(c) ? ' on' : ''}`} onClick={() => setF({ ...f, categories: f.categories!.includes(c) ? f.categories!.filter(x => x !== c) : [...f.categories!, c as TaskCategory] })}>{c}</span>)}</div></div>
        <label className="field"><span>Бонусный опыт (за то, что умел до хаба)</span><input type="number" className="input" value={f.xp || 0} onChange={e => setF({ ...f, xp: +e.target.value })} /></label>
        <div className="field"><span>Иконка</span><div className="row wrap" style={{ gap: 5 }}>{ICON_CHOICES.slice(0, 60).map(i => <span key={i} className="btn icon sm" style={f.icon === i ? { borderColor: f.color, color: f.color } : undefined} onClick={() => setF({ ...f, icon: i })}><Icon name={i} size={14} /></span>)}</div></div>
        <div className="row">{['#D4AF37', '#5FD3A3', '#9B7BFF', '#FF5C5C', '#4FA8FF', '#FF9F43', '#FF6FB5'].map(c => <span key={c} onClick={() => setF({ ...f, color: c })} style={{ width: 24, height: 24, borderRadius: 6, background: c, cursor: 'pointer', outline: f.color === c ? '2px solid #fff' : 'none', outlineOffset: 2 }} />)}</div>
      </div>
    </Modal>
  )
}

function ResultForm({ onClose, skillId }: { onClose: () => void; skillId?: string }) {
  const s = useStore()
  const [f, setF] = useState({ title: '', skillId: skillId || '', value: '', unit: '', note: '', date: dayKey() })
  return (
    <Modal title="Записать результат" onClose={onClose} foot={<button className="btn gold" onClick={() => { if (!f.title) return; s.addResult({ ...f, skillId: f.skillId || undefined, value: f.value ? +f.value : undefined }); onClose() }}>Сохранить</button>}>
      <div className="col" style={{ gap: 12 }}>
        <label className="field"><span>Что получилось</span><input className="input" autoFocus value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Сделал первую риг-анимацию с нуля" /></label>
        <div className="grid g3">
          <label className="field"><span>Навык</span><select className="select" value={f.skillId} onChange={e => setF({ ...f, skillId: e.target.value })}><option value="">—</option>{s.skills.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label className="field"><span>Число</span><input type="number" className="input" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} placeholder="100" /></label>
          <label className="field"><span>Ед.</span><input className="input" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })} placeholder="игроков" /></label>
        </div>
        <label className="field"><span>Дата</span><input type="date" className="input" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
        <label className="field"><span>Заметка</span><textarea className="textarea" rows={2} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></label>
      </div>
    </Modal>
  )
}

function Learning() {
  const s = useStore()
  const [sk, setSk] = useState(s.skills[0]?.id || '')
  const [f, setF] = useState({ title: '', type: 'course' as LearnItem['type'], url: '' })
  const [pm, setPm] = useState({ minutes: '', note: '' })
  const items = s.learning.filter(l => l.skillId === sk)
  const prac = s.practice.filter(p => p.skillId === sk).sort((a, b) => b.at - a.at)
  const cur = s.skills.find(x => x.id === sk)
  if (!s.skills.length) return <Empty icon="Brain" title="Сначала добавь навык" />
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(200px,260px) minmax(0,1fr)', alignItems: 'start' }}>
      <div className="panel" style={{ padding: 10 }}>{s.skills.map(x => <div key={x.id} className={`nav-item${x.id === sk ? ' on' : ''}`} onClick={() => setSk(x.id)}><Icon name={x.icon} size={15} color={x.color} />{x.name}<span className="count">{s.learning.filter(l => l.skillId === x.id && !l.done).length || ''}</span></div>)}</div>
      <div className="col" style={{ gap: 16 }}>
        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>План обучения: {cur?.name}</div>
          <div className="row wrap">
            <input className="input" style={{ flex: '2 1 220px' }} placeholder="Курс, книга, видео, практический проект…" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
            <select className="select" style={{ width: 'auto' }} value={f.type} onChange={e => setF({ ...f, type: e.target.value as any })}>{Object.entries(LT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input className="input" style={{ flex: '1 1 160px' }} placeholder="ссылка" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} />
            <button className="btn gold" onClick={() => { if (!f.title.trim()) return; s.put('learning', { id: uid(), skillId: sk, title: f.title.trim(), type: f.type, url: f.url || undefined, progress: 0, done: false, createdAt: Date.now() }); setF({ ...f, title: '', url: '' }) }}><Plus size={14} /></button>
          </div>
          <div className="col" style={{ gap: 8, marginTop: 12 }}>
            {items.map(l => (
              <div key={l.id} className="task" style={{ cursor: 'default', alignItems: 'center', opacity: l.done ? .6 : 1 }}>
                <span className="tag">{LT[l.type]}</span>
                <div className="grow"><div style={{ fontWeight: 600 }}>{l.url ? <a href={l.url} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{l.title}</a> : l.title}</div>
                  <div className="row" style={{ gap: 8, marginTop: 6 }}><input type="range" min={0} max={100} step={5} value={l.progress} className="mood" style={{ flex: 1 }} onChange={e => s.patch('learning', l.id, { progress: +e.target.value, done: +e.target.value >= 100 })} /><b className="mono" style={{ width: 40 }}>{l.progress}%</b></div></div>
                <button className="btn ghost icon sm" onClick={() => s.remove('learning', l.id)}><X size={12} /></button>
              </div>
            ))}
            {!items.length && <div className="mute2" style={{ fontSize: 13 }}>Добавь, что будешь изучать. Попроси ИИ составить план — он сам добавит пункты.</div>}
          </div>
        </div>
        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Практика</div>
          <div className="row"><input type="number" className="input" style={{ width: 120 }} placeholder="минут" value={pm.minutes} onChange={e => setPm({ ...pm, minutes: e.target.value })} /><input className="input" placeholder="что делал" value={pm.note} onChange={e => setPm({ ...pm, note: e.target.value })} />
            <button className="btn gold" onClick={() => { if (!+pm.minutes) return; s.put('practice', { id: uid(), skillId: sk, at: Date.now(), minutes: +pm.minutes, note: pm.note }); setPm({ minutes: '', note: '' }) }}><Plus size={14} />Записать</button></div>
          <div className="row between mute" style={{ fontSize: 13, margin: '12px 0 6px' }}><span>Всего практики</span><b className="gold">{Math.round(prac.reduce((a, p) => a + p.minutes, 0) / 6) / 10} ч</b></div>
          {prac.slice(0, 10).map(p => <div key={p.id} className="row" style={{ gap: 10, fontSize: 13, padding: '5px 0', borderBottom: '1px solid var(--line)' }}><span className="mute2">{fmtDate(p.at)}</span><b>{p.minutes} мин</b><span className="grow mute">{p.note}</span><button className="btn ghost icon sm" onClick={() => s.remove('practice', p.id)}><X size={11} /></button></div>)}
        </div>
      </div>
    </div>
  )
}

const LT: Record<LearnItem['type'], string> = { course: 'Курс', book: 'Книга', video: 'Видео', practice: 'Практика', project: 'Проект', other: 'Другое' }

export default function Skills() {
  const s = useStore()
  const [tab, setTab] = useState<'skills' | 'learn' | 'ai'>('skills')
  const d = pickData(s)
  const [edit, setEdit] = useState<Skill | 'new' | null>(null)
  const [res, setRes] = useState<string | false>(false)
  const groups = [...new Set(s.skills.map(x => x.group))]
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Древо навыков</div><div className="h1" style={{ marginTop: 6 }}>Умения и результаты</div></div>
        <div className="row"><Seg value={tab} onChange={setTab} options={[['skills', 'Навыки'], ['learn', 'Обучение и практика'], ['ai', 'Наставник']]} /><button className="btn" onClick={() => setRes('')}><Trophy size={14} />Результат</button><button className="btn gold" onClick={() => setEdit('new')}><Plus size={14} />Навык</button></div>
      </div>
      {tab === 'learn' && <Learning />}
      {tab === 'ai' && <AiChat section="skills" />}
      {tab === 'skills' && <>
      <div className="mute" style={{ marginTop: -10, marginBottom: 18, fontSize: 13 }}>Опыт копится сам: 60 XP за час работы в связанных проектах, 25 XP за закрытую задачу нужного раздела, 40 XP за записанный результат.</div>
      {groups.map(g => (
        <div key={g} style={{ marginBottom: 22 }}>
          <div className="eyebrow" style={{ marginBottom: 10 }}>{g}</div>
          <div className="grid g4">
            {s.skills.filter(x => x.group === g).map(sk => {
              const xp = skillXp(d, sk)
              const l = levelFromXp(xp)
              const hours = s.sessions.filter(x => sk.projectIds.includes(x.projectId)).reduce((a, x) => a + x.activeMs, 0)
              const rs = s.results.filter(r => r.skillId === sk.id)
              return (
                <div key={sk.id} className="panel" style={{ borderColor: sk.color + '33' }}>
                  <div className="row" style={{ gap: 14 }}>
                    <Ring v={l.progress * 100} size={64} stroke={5} color={sk.color}><Icon name={sk.icon} size={22} color={sk.color} /></Ring>
                    <div className="grow">
                      <div style={{ fontWeight: 700 }}>{sk.name}</div>
                      <div className="row" style={{ gap: 6, marginTop: 2 }}><span style={{ font: '700 20px var(--head)', color: sk.color }}>Ур. {l.lvl}</span><span className="mute2" style={{ fontSize: 11 }}>{xp} XP</span></div>
                    </div>
                    <button className="btn ghost icon sm" onClick={() => setEdit(sk)}><Pencil size={13} /></button>
                  </div>
                  <Bar v={l.progress * 100} thin color={sk.color} style={{ marginTop: 12 }} />
                  <div className="row between mute2" style={{ fontSize: 11, marginTop: 6 }}><span>{fmtHours(hours)} практики</span><span>ещё {l.next} XP</span></div>
                  {rs.slice(0, 2).map(r => <div key={r.id} className="row" style={{ gap: 6, fontSize: 12, marginTop: 8 }}><Trophy size={11} color={sk.color} /><span className="grow">{r.title}</span>{r.value != null && <b>{r.value} {r.unit}</b>}</div>)}
                  <button className="btn ghost sm" style={{ marginTop: 8, width: '100%' }} onClick={() => setRes(sk.id)}><Plus size={12} />результат</button>
                </div>
              )
            })}
          </div>
        </div>
      ))}

      <div className="panel" style={{ marginTop: 8 }}>
        <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Лента результатов</div></div>
        {s.results.map(r => {
          const sk = s.skills.find(x => x.id === r.skillId)
          return (
            <div key={r.id} className="row" style={{ gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
              <div className="ach-ico" style={{ width: 34, height: 34, borderColor: sk?.color || 'var(--gold)', color: sk?.color || 'var(--gold)' }}><Trophy size={14} /></div>
              <div className="grow"><div style={{ fontWeight: 600 }}>{r.title}</div><div className="mute2" style={{ fontSize: 12 }}>{fmtDate(r.date)}{sk ? ` · ${sk.name}` : ''}{r.note ? ` · ${r.note}` : ''}</div></div>
              {r.value != null && <b className="gold" style={{ fontFamily: 'var(--head)', fontSize: 18 }}>{r.value} <small className="mute">{r.unit}</small></b>}
              <button className="btn ghost icon sm" onClick={() => s.deleteResult(r.id)}><Trash2 size={12} /></button>
            </div>
          )
        })}
        {!s.results.length && <Empty icon="Trophy" title="Пока нет результатов" text="Первые 100 игроков, сданный экзамен, 1000 подписчиков — записывай всё." />}
      </div>
      </>}
      {edit && <SkillForm init={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
      {res !== false && <ResultForm skillId={res || undefined} onClose={() => setRes(false)} />}
    </>
  )
}
