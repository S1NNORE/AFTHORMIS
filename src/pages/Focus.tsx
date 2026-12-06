import { useState, useEffect } from 'react'
import { Play, Pause, Square, Plus, Coffee, Activity, Moon, MousePointer2 } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Modal, Empty, Ring } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtClock, fmtHours, fmtTime, dayKey, ago } from '../util'
import { todayMs } from '../derived'
import { isTauri } from '../bridge'

export default function Focus() {
  const s = useStore()
  const f = s.focus
  const [pid, setPid] = useState(f.projectId || s.settings.activeProjectId || s.projects[0]?.id)
  const [tid, setTid] = useState(f.taskId || '')
  const [next, setNext] = useState(f.nextStep || '')
  const [manual, setManual] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  // круг подстраивается под ширину экрана — на телефоне не вылезает за край
  const orb = Math.max(220, Math.min(320, (typeof window !== 'undefined' ? window.innerWidth : 1400) < 820 ? window.innerWidth - 92 : 320))

  const p = s.projects.find(x => x.id === (f.running ? f.projectId : pid))
  const tasks = s.tasks.filter(t => t.projectId === pid && t.status !== 'done')
  const task = s.tasks.find(t => t.id === (f.running ? f.taskId : tid))
  const total = f.activeMs + f.idleMs + f.breakMs
  const today = s.sessions.filter(x => dayKey(x.start) === dayKey()).sort((a, b) => b.start - a.start)
  const tMs = todayMs(pickData(s)) + (f.running ? f.activeMs + f.idleMs : 0)
  const idleNow = f.lastActivity ? Date.now() - f.lastActivity : 0
  const goal = s.settings.dailyGoalMinutes * 6e4

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Focus system</div><div className="h1" style={{ marginTop: 6 }}>Рабочая сессия</div></div>
        <button className="btn" onClick={() => setManual(true)}><Plus size={14} />Добавить время вручную</button>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
        <div className="panel gothic" style={{ padding: '34px 24px', textAlign: 'center', borderColor: p ? p.color + '44' : undefined }}>
          <div className={`focus-orb${f.paused || !f.running ? ' paused' : ''}`} style={{ ['--orb' as any]: orb + 'px' }}>
            <Ring v={f.running ? ((f.activeMs + f.idleMs) / goal) * 100 : 0} size={orb} stroke={6} color={p?.color}>
              <div className="eyebrow" style={{ color: f.paused ? 'var(--warn)' : f.running ? 'var(--ok)' : 'var(--mute2)' }}>{f.paused ? 'Пауза' : f.running ? 'Текущая сессия' : 'Готов к работе'}</div>
              <div className="focus-clock" style={{ margin: '10px 0 6px', fontSize: Math.round(orb * 0.15) }}>{fmtClock(f.activeMs + f.idleMs)}</div>
              {p && <div className="row" style={{ justifyContent: 'center', gap: 6, color: p.color, fontWeight: 700, maxWidth: orb * 0.7, margin: '0 auto' }}><Icon name={p.icon} size={15} style={{ flex: 'none' }} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span></div>}
            </Ring>
          </div>

          {f.running && (
            <div className="grid g3 keep3" style={{ maxWidth: 520, margin: '26px auto 0', gap: 10 }}>
              {[['Активно', f.activeMs, Activity, 'var(--ok)'], ['Перерыв', f.breakMs, Coffee, 'var(--warn)'], ['Простой', f.idleMs, Moon, 'var(--mute)']].map(([l, v, I, c]: any) => (
                <div key={l} style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(0,0,0,.2)', border: '1px solid var(--line)' }}>
                  <div className="row" style={{ gap: 6, justifyContent: 'center', color: c }}><I size={13} /><span className="eyebrow" style={{ fontSize: 9.5 }}>{l}</span></div>
                  <div className="mono" style={{ fontSize: 18, marginTop: 4 }}>{fmtClock(v).slice(0, 5)}</div>
                </div>
              ))}
            </div>
          )}

          {f.running ? (
            <>
              <div className="row mute" style={{ justifyContent: 'center', gap: 6, marginTop: 16, fontSize: 13 }}><MousePointer2 size={13} />Последняя активность: {idleNow < 60_000 ? 'только что' : ago(f.lastActivity!)} {isTauri() ? '· по всей системе' : '· в окне хаба'}</div>
              {(task || f.nextStep) && (
                <div style={{ maxWidth: 520, margin: '18px auto 0', textAlign: 'left' }} className="panel">
                  {task && <><div className="eyebrow">Текущая задача</div><div style={{ fontWeight: 700, marginTop: 3, cursor: 'pointer' }} onClick={() => s.go('task', { id: task.id })}>{task.title}</div></>}
                  {f.nextStep && <><div className="eyebrow" style={{ marginTop: task ? 10 : 0 }}>Следующий шаг</div><div style={{ marginTop: 3 }}>{f.nextStep}</div></>}
                </div>
              )}
              <div className="row" style={{ justifyContent: 'center', marginTop: 22 }}>
                <button className="btn" style={{ padding: '11px 22px' }} onClick={() => s.setFocus({ paused: !f.paused, lastTick: Date.now(), lastActivity: Date.now() })}>{f.paused ? <><Play size={16} />Продолжить</> : <><Pause size={16} />Пауза</>}</button>
                <button className="btn gold" style={{ padding: '11px 22px' }} onClick={() => {
                  const note = prompt('Что успел за сессию? (можно пусто)') || undefined
                  if (note && task) s.updateTask(task.id, {}, `Сессия: ${note}`)
                  s.stopFocus(note)
                }}><Square size={15} />Завершить</button>
              </div>
            </>
          ) : (
            <div className="col" style={{ maxWidth: 460, margin: '26px auto 0', textAlign: 'left', gap: 12 }}>
              <label className="field"><span>Проект</span><select className="select" value={pid} onChange={e => { setPid(e.target.value); setTid('') }}>{s.projects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              <label className="field"><span>Задача (необязательно)</span><select className="select" value={tid} onChange={e => setTid(e.target.value)}><option value="">— просто работаю над проектом —</option>{tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
              <label className="field"><span>Следующий шаг — напомню при простое</span><input className="input" value={next} onChange={e => setNext(e.target.value)} placeholder="Проверить переходы между атаками" /></label>
              <button className="btn gold" style={{ padding: 13, fontSize: 15 }} onClick={() => { s.startFocus(pid!, tid || undefined, next || undefined); if (tid) s.setStatus(tid, 'doing') }}><Play size={17} />Начать сессию</button>
            </div>
          )}
        </div>

        <div className="col" style={{ gap: 16 }}>
          <div className="panel">
            <div className="row between"><span className="eyebrow">Сегодня</span><span className="mono gold">{fmtHours(tMs)} / {fmtHours(goal)}</span></div>
            <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${Math.min(100, (tMs / goal) * 100)}%` }} /></div>
            <div className="col" style={{ gap: 0, marginTop: 14 }}>
              {today.map(x => {
                const xp = s.projects.find(p => p.id === x.projectId)
                return <div key={x.id} className="row" style={{ gap: 10, padding: '8px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
                  <span className="proj-dot" style={{ background: xp?.color }} /><span className="mono mute2">{fmtTime(x.start)}–{fmtTime(x.end)}</span><span className="grow">{xp?.short}{x.note ? ` · ${x.note}` : ''}</span><b>{fmtHours(x.activeMs)}</b>
                  <button className="btn ghost icon sm" onClick={() => confirm('Удалить сессию?') && s.deleteSession(x.id)}>×</button>
                </div>
              })}
              {!today.length && <div className="mute2" style={{ fontSize: 13 }}>Сессий сегодня ещё не было.</div>}
            </div>
          </div>

          <div className="panel">
            <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Как это работает</div>
            <div className="col mute" style={{ gap: 8, fontSize: 13 }}>
              <div>• Хаб следит за мышью и клавиатурой{isTauri() ? ' во всей системе — можно сидеть в Studio или Blender' : ' в своём окне. В десктоп-версии — во всей системе'}.</div>
              <div>• До 2 минут без движения — «думаю», это рабочее время.</div>
              <div>• Через <b className="gold">{s.settings.afkMinutes} мин</b> простоя придёт мягкое уведомление — сам решишь, работа это была или перерыв.</div>
              <div>• Никаких блокировок и закрытия игр.</div>
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              <span className="mute" style={{ fontSize: 12.5 }}>AFK через</span>
              <input type="range" min={5} max={60} step={5} value={s.settings.afkMinutes} onChange={e => s.setSettings({ afkMinutes: +e.target.value })} className="grow mood" />
              <b className="mono gold">{s.settings.afkMinutes}м</b>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <span className="mute" style={{ fontSize: 12.5 }}>Цель на день</span>
              <input type="range" min={30} max={600} step={30} value={s.settings.dailyGoalMinutes} onChange={e => s.setSettings({ dailyGoalMinutes: +e.target.value })} className="grow mood" />
              <b className="mono gold">{fmtHours(s.settings.dailyGoalMinutes * 6e4)}</b>
            </div>
          </div>

          <div className="panel gothic" style={{ fontStyle: 'italic', color: '#DCD6C4', fontSize: 14, lineHeight: 1.6 }}>
            Цель — не максимум часов, а регулярность возвращения к проекту. Отдыхай так, чтобы возвращаться было приятно.
          </div>
        </div>
      </div>

      {manual && <ManualSession onClose={() => setManual(false)} />}
    </>
  )
}

function ManualSession({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [pid, setPid] = useState(s.settings.activeProjectId || s.projects[0].id)
  const [date, setDate] = useState(dayKey())
  const [min, setMin] = useState(60)
  const [note, setNote] = useState('')
  return (
    <Modal title="Добавить время" onClose={onClose} foot={<button className="btn gold" onClick={() => {
      const end = date === dayKey() ? Date.now() : new Date(date + 'T20:00').getTime()
      s.addSession({ projectId: pid, start: end - min * 6e4, end, activeMs: min * 6e4, breakMs: 0, note, manual: true })
      s.log(`+${min} мин вручную`, pid, 'Timer'); onClose()
    }}>Добавить</button>}>
      <div className="col" style={{ gap: 12 }}>
        <label className="field"><span>Проект</span><select className="select" value={pid} onChange={e => setPid(e.target.value)}>{s.projects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <div className="grid g2"><label className="field"><span>Дата</span><input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label className="field"><span>Минут</span><input type="number" className="input" value={min} min={5} step={5} onChange={e => setMin(+e.target.value)} /></label></div>
        <label className="field"><span>Заметка</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="Работал без хаба" /></label>
      </div>
    </Modal>
  )
}

