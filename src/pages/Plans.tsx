import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, X, Star } from 'lucide-react'
import { useStore } from '../store'
import { Chk, Seg, Bar, TaskRow, ProjBadge } from '../components/ui'
import type { PlanScope } from '../types'
import { dayKey, monthKey, isoWeek, addDays, parseDay, monthName, fmtDateLong, uid, guessProject } from '../util'

function keyFor(scope: PlanScope, d: Date) {
  return scope === 'year' ? String(d.getFullYear()) : scope === 'month' ? monthKey(d) : scope === 'week' ? isoWeek(d) : dayKey(d)
}
function shift(scope: PlanScope, d: Date, n: number) {
  const x = new Date(d)
  if (scope === 'year') x.setFullYear(x.getFullYear() + n)
  else if (scope === 'month') x.setMonth(x.getMonth() + n, 1)
  else if (scope === 'week') return addDays(x, 7 * n)
  else return addDays(x, n)
  return x
}
function label(scope: PlanScope, d: Date) {
  if (scope === 'year') return `${d.getFullYear()} год`
  if (scope === 'month') return `${monthName(d.getMonth())} ${d.getFullYear()}`
  if (scope === 'week') { const mon = addDays(d, -((d.getDay() + 6) % 7)); const sun = addDays(mon, 6); return `Неделя ${isoWeek(d).split('W')[1]} · ${mon.getDate()}.${mon.getMonth() + 1}–${sun.getDate()}.${sun.getMonth() + 1}` }
  return fmtDateLong(d)
}
const PARENT: Record<PlanScope, PlanScope | null> = { year: null, month: 'year', week: 'month', day: 'week' }
const SCOPE_RU: Record<PlanScope, string> = { year: 'Год', month: 'Месяц', week: 'Неделя', day: 'День' }

export default function Plans() {
  const s = useStore()
  const [scope, setScope] = useState<PlanScope>('month')
  const [date, setDate] = useState(new Date())
  const [txt, setTxt] = useState('')
  const key = keyFor(scope, date)
  const plan = s.getPlan(scope, key)
  const parent = PARENT[scope] ? s.getPlan(PARENT[scope]!, keyFor(PARENT[scope]!, date)) : null
  const done = plan.goals.filter(g => g.done).length
  const isPast = scope === 'day' ? key < dayKey() : false

  const add = () => {
    if (!txt.trim()) return
    const pid = guessProject(txt, s.projects, s.entities)?.id
    s.updatePlan(scope, key, p => { p.goals.push({ id: uid(), text: txt.trim(), done: false, projectId: pid }) })
    setTxt('')
  }
  const dueTasks = scope === 'day' ? s.tasks.filter(t => t.due === key && t.status !== 'done') : scope === 'week' ? s.tasks.filter(t => t.due && t.status !== 'done' && isoWeek(parseDay(t.due)) === key) : []

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Год → месяц → неделя → день</div><div className="h1" style={{ marginTop: 6 }}>Планы и итоги</div></div>
        <Seg value={scope} onChange={setScope} options={(['year', 'month', 'week', 'day'] as PlanScope[]).map(k => [k, SCOPE_RU[k]])} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
        <div className="panel gothic" style={{ padding: 24 }}>
          <div className="row between">
            <button className="btn ghost icon" onClick={() => setDate(shift(scope, date, -1))}><ChevronLeft size={18} /></button>
            <div style={{ textAlign: 'center' }}><div className="h1" style={{ fontSize: 22 }}>{label(scope, date)}</div>{key !== keyFor(scope, new Date()) && <button className="btn ghost sm" onClick={() => setDate(new Date())}>к текущему</button>}</div>
            <button className="btn ghost icon" onClick={() => setDate(shift(scope, date, 1))}><ChevronRight size={18} /></button>
          </div>
          <div className="row" style={{ gap: 12, margin: '20px 0 16px' }}><div className="grow"><Bar v={plan.goals.length ? (done / plan.goals.length) * 100 : 0} /></div><span className="mono gold">{done}/{plan.goals.length}</span></div>

          <div className="col" style={{ gap: 6 }}>
            {plan.goals.map(g => (
              <div key={g.id} className="task" style={{ alignItems: 'center' }}>
                <Chk on={g.done} onClick={() => s.updatePlan(scope, key, p => { p.goals = p.goals.map(x => x.id === g.id ? { ...x, done: !x.done } : x) })} />
                <span className="grow task-title" style={{ textDecoration: g.done ? 'line-through' : '', color: g.done ? 'var(--mute2)' : '' }}>{g.text}</span>
                <ProjBadge p={s.projects.find(p => p.id === g.projectId)} />
                <button className="btn ghost icon sm" onClick={() => s.updatePlan(scope, key, p => { p.goals = p.goals.filter(x => x.id !== g.id) })}><X size={12} /></button>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 10 }}><input className="input" placeholder={scope === 'year' ? 'Цель на год: выпустить свою игру в открытый доступ' : 'Цель… Enter'} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} /><button className="btn gold" onClick={add}><Plus size={15} /></button></div>

          <div className="sep" style={{ margin: '22px 0' }} />
          <div className="row between"><div className="h2" style={{ fontSize: 13 }}>Итог {scope === 'day' ? 'дня' : scope === 'week' ? 'недели' : scope === 'month' ? 'месяца' : 'года'}</div>
            <div className="row" style={{ gap: 2 }}>{[1, 2, 3, 4, 5].map(n => <Star key={n} size={18} style={{ cursor: 'pointer' }} fill={(plan.rating || 0) >= n ? 'var(--gold)' : 'none'} color="var(--gold)" onClick={() => s.updatePlan(scope, key, p => { p.rating = n })} />)}</div>
          </div>
          <textarea className="textarea" rows={5} style={{ marginTop: 10 }} value={plan.result} placeholder="Что получилось, что нет, чему научился. Не только часы — важные шаги тоже считаются." onChange={e => s.updatePlan(scope, key, p => { p.result = e.target.value })} />
          {isPast && !plan.result && <div className="mute2" style={{ fontSize: 12, marginTop: 6 }}>День прошёл — запиши итог, пока помнишь.</div>}
        </div>

        <div className="col" style={{ gap: 16 }}>
          {parent && (
            <div className="panel">
              <div className="eyebrow" style={{ marginBottom: 8 }}>Цели на {SCOPE_RU[PARENT[scope]!].toLowerCase()}</div>
              {parent.goals.length ? parent.goals.map(g => <div key={g.id} className="row" style={{ gap: 8, padding: '4px 0', fontSize: 13 }}><Chk on={g.done} size={15} onClick={() => s.updatePlan(PARENT[scope]!, parent.key, p => { p.goals = p.goals.map(x => x.id === g.id ? { ...x, done: !x.done } : x) })} /><span className="grow">{g.text}</span>
                <button className="btn ghost sm" title="Взять в текущий план" onClick={() => s.updatePlan(scope, key, p => { p.goals.push({ id: uid(), text: g.text, done: false, projectId: g.projectId }) })}><Plus size={11} /></button></div>)
                : <div className="mute2" style={{ fontSize: 13 }}>Не заданы. <button className="btn ghost sm" onClick={() => setScope(PARENT[scope]!)}>Задать</button></div>}
            </div>
          )}
          {dueTasks.length > 0 && (
            <div className="panel"><div className="eyebrow" style={{ marginBottom: 8 }}>Задачи со сроком в этот период</div><div className="col" style={{ gap: 7 }}>{dueTasks.map(t => <TaskRow key={t.id} t={t} />)}</div></div>
          )}
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 8 }}>Прошлые итоги</div>
            {s.plans.filter(p => p.scope === scope && p.key !== key && (p.result || p.goals.length)).sort((a, b) => b.key.localeCompare(a.key)).slice(0, 6).map(p => (
              <div key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)', cursor: 'pointer' }} onClick={() => setDate(scope === 'week' ? date : parseDay(p.key.length === 4 ? p.key + '-01-01' : p.key.length === 7 ? p.key + '-01' : p.key))}>
                <div className="row between"><b className="mono" style={{ fontSize: 12.5 }}>{p.key}</b><span className="mute2" style={{ fontSize: 12 }}>{p.goals.filter(g => g.done).length}/{p.goals.length} {'★'.repeat(p.rating || 0)}</span></div>
                {p.result && <div className="mute" style={{ fontSize: 12.5, marginTop: 2 }}>{p.result.slice(0, 120)}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
