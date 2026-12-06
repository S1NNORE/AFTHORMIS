import { useEffect, useState } from 'react'
import { Flame, Play, ChevronRight, Target, CheckCircle2, Clock, Activity, Sparkles, ImagePlus, Trophy } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Bar, Ring, TaskRow, Empty, Thumb, ProjBadge } from '../components/ui'
import { Icon } from '../components/icons'
import { activeMode, fitsMode, modeProject } from '../modes'
import { Icon as ModeIcon } from '../components/icons'
import { projectProgress, milestoneProgress, projectMs, hotTasks, streaks, todayMs, weekSeries, entityProgress, totalMs } from '../derived'
import { fmtDateLong, fmtHours, ago, parseDay, dayKey, addDays } from '../util'
import { occurrencesOn, CAT_META, toMin } from '../schedule'
import { CalendarCheck, Smile } from 'lucide-react'

const WISDOM = [
  'Не измеряй день только часами. Одна сложная механика, которую откладывал неделю, ценнее восьми часов бессистемного сидения в Studio.',
  'Не доводи до идеала всё до закрытого теста. Нужна реальная обратная связь.',
  'Цель — не работать без отдыха, а отдыхать так, чтобы возвращение к проекту было естественным.',
  'Маленький шаг сегодня лучше идеального плана на завтра.',
  'Content → Polish → Testing. Сначала герои, потом блеск, потом люди.',
]

export function Showcase({ projectId, height }: { projectId?: string; height?: number }) {
  const s = useStore()
  const list = s.media.filter(m => !m.hidden && (!projectId || m.projectId === projectId)).sort((a, b) => a.takenAt.localeCompare(b.takenAt))
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!s.settings.autoSlideshow || list.length < 2) return
    const t = setInterval(() => setI(x => (x + 1) % list.length), 7000)
    return () => clearInterval(t)
  }, [list.length, s.settings.autoSlideshow])
  if (!list.length) return (
    <div className="showcase" style={{ display: 'grid', placeItems: 'center', height }}>
      <Empty icon="Camera" title="Здесь будет история твоей игры" text="Загружай скриншоты и видео — они будут сами листаться, напоминая, как всё начиналось." action={<button className="btn gold" onClick={() => s.go('gallery')}><ImagePlus size={15} />В галерею</button>} />
    </div>
  )
  const m = list[i % list.length]
  const p = s.projects.find(x => x.id === m.projectId)
  const days = Math.round((Date.now() - +parseDay(m.takenAt)) / 864e5)
  return (
    <div className="showcase" style={height ? { aspectRatio: 'auto', height } : undefined} onClick={() => s.go('gallery', { open: m.id })}>
      <Thumb key={m.id} id={m.id} full={m.type === 'image'} style={{}} />
      <div className="ov">
        <div className="row between">
          <div>
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{days <= 0 ? 'Сегодня' : `${days} дн. назад`} · {i % list.length + 1}/{list.length}</div>
            <div style={{ fontWeight: 700, fontSize: 16, marginTop: 2 }}>{m.caption || m.name}</div>
          </div>
          <ProjBadge p={p} />
        </div>
        <div className="row" style={{ gap: 4, marginTop: 10 }}>
          {list.slice(0, 24).map((x, k) => <i key={x.id} onClick={e => { e.stopPropagation(); setI(k) }} style={{ height: 3, flex: 1, borderRadius: 2, background: k === i % list.length ? 'var(--gold)' : 'rgba(255,255,255,.18)', cursor: 'pointer' }} />)}
        </div>
      </div>
    </div>
  )
}

function TodayPanel() {
  const s = useStore()
  const d = pickData(s)
  const today = occurrencesOn(d, dayKey())
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes()
  const rest = today.filter(o => !o.time || toMin(o.end || o.time) >= nowMin)
  const tomorrow = occurrencesOn(d, dayKey(addDays(new Date(), 1)))
  const j = s.journal.find(x => x.date === dayKey())
  const moods = [[20, '😞'], [40, '😕'], [60, '😐'], [80, '🙂'], [95, '🤩']] as const
  return (
    <div className="panel">
      <div className="panel-head"><div className="h2 row" style={{ fontSize: 13, gap: 7 }}><CalendarCheck size={14} />Сегодня</div><button className="btn ghost sm" onClick={() => s.go('schedule')}>Расписание</button></div>
      <div className="col" style={{ gap: 6 }}>
        {rest.slice(0, 4).map(o => {
          const live = o.time && toMin(o.time) <= nowMin && nowMin <= toMin(o.end || o.time) + 1
          return (
            <div key={o.ev.id} className="row" style={{ gap: 10, cursor: 'pointer' }} onClick={() => s.go('schedule')}>
              <span className="mono" style={{ width: 44, fontSize: 12.5, color: live ? 'var(--ok)' : 'var(--mute)' }}>{o.time || 'день'}</span>
              <i style={{ width: 3, height: 22, borderRadius: 2, background: CAT_META[o.ev.category].color }} />
              <span className="grow" style={{ fontWeight: 600, fontSize: 13.5 }}>{o.title}</span>
              {live && <span className="tag" style={{ color: 'var(--ok)' }}><span className="live-dot" style={{ width: 6, height: 6 }} />идёт</span>}
            </div>
          )
        })}
        {!rest.length && <div className="mute2" style={{ fontSize: 13 }}>{today.length ? 'На сегодня всё прошло ✓' : 'Сегодня по расписанию свободно'}{tomorrow.length ? ` · завтра: ${tomorrow.slice(0, 2).map(o => `${o.time || ''} ${o.title}`).join(', ')}` : ''}</div>}
      </div>
      <div className="sep" style={{ margin: '12px 0' }} />
      <div className="row between">
        <span className="mute row" style={{ gap: 6, fontSize: 12.5 }}><Smile size={14} />Как ты сейчас?{j?.moodLog?.length ? ` · отметок: ${j.moodLog.length}` : ''}</span>
        <div className="row" style={{ gap: 4 }}>{moods.map(([v, e]) => <button key={v} className="btn ghost icon sm" style={{ fontSize: 17, padding: '2px 5px' }} onClick={() => { s.logMood(v); s.toast({ title: 'Настроение отмечено', text: `${e} записано в ежедневник`, icon: 'Heart' }) }}>{e}</button>)}</div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const s = useStore()
  const d = pickData(s)
  const mode = activeMode(s.settings)
  const p = s.projects.find(x => x.id === s.settings.activeProjectId) || modeProject(mode, s.projects) || s.projects[0]
  const prog = projectProgress(d, p)
  const pt = s.tasks.filter(t => t.projectId === p.id)
  const done = pt.filter(t => t.status === 'done').length
  const doing = pt.filter(t => t.status === 'doing').length
  const open = pt.filter(t => t.status !== 'done').length
  const hot = mode?.quiet ? [] : hotTasks(d).filter(x => !mode || fitsMode(mode, x.t) || x.h === 'overdue').slice(0, 6)
  const st = streaks(d)
  const tMs = todayMs(d) + (s.focus.running ? s.focus.activeMs + s.focus.idleMs : 0)
  const goal = s.settings.dailyGoalMinutes * 6e4
  const week = weekSeries(d, 7)
  const maxW = Math.max(...week.map(w => w.ms), 1)
  const chars = s.entities.filter(e => e.projectId === p.id && e.kind === 'character')
  const nextTask = pt.filter(t => t.status === 'doing')[0] || pt.filter(t => t.status === 'todo').sort((a, b) => (b.priority === 'high' ? 1 : 0) - (a.priority === 'high' ? 1 : 0))[0]
  const wisdom = WISDOM[new Date().getDate() % WISDOM.length]
  const h = new Date().getHours()
  const hello = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">{fmtDateLong()}</div>
          <div className="h1" style={{ marginTop: 6 }}>{hello}, {s.settings.userName}</div>
        </div>
        <div className="seg">
          {s.projects.filter(x => x.status === 'active').map(x => (
            <button key={x.id} className={x.id === p.id ? 'on' : ''} onClick={() => s.setSettings({ activeProjectId: x.id })}>{x.short}</button>
          ))}
        </div>
      </div>
      {mode && <div className="mode-banner" style={{ borderColor: mode.color + '55', background: `linear-gradient(90deg, ${mode.color}1c, transparent)` }}>
        <ModeIcon name={mode.icon} size={20} color={mode.color} />
        <div className="grow"><div style={{ fontWeight: 800, color: mode.color }}>Режим «{mode.name}»</div><div className="mute" style={{ fontSize: 13 }}>{mode.tip}</div></div>
        {mode.quiet && <button className="btn sm" onClick={() => s.go('mind', { tab: 'diary' })}>Как я сейчас?</button>}
      </div>}

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.55fr) minmax(0,1fr)' }}>
        {/* Главная панель проекта */}
        <div className="panel gothic" style={{ padding: 24, borderColor: p.color + '44' }}>
          <div className="row between wrap" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 14 }}>
              <div className="lib-ico" style={{ background: p.color + '18', color: p.color, width: 52, height: 52 }}><Icon name={p.icon} size={26} /></div>
              <div>
                <div className="row" style={{ gap: 8 }}><span className="h1" style={{ fontSize: 24, color: p.color }}>{p.short}</span><span className="tag" style={{ color: 'var(--ok)', borderColor: '#5FD3A344' }}><span className="live-dot" style={{ width: 6, height: 6 }} />{p.status === 'active' ? 'IN DEVELOPMENT' : p.status.toUpperCase()}</span></div>
                <div className="mute" style={{ fontSize: 13 }}>{p.name}</div>
              </div>
            </div>
            <button className="btn sm" onClick={() => s.go('project', { id: p.id })}>Открыть проект<ChevronRight size={14} /></button>
          </div>

          <div className="row wrap" style={{ gap: 28, marginTop: 22, alignItems: 'center' }}>
            <Ring v={prog} size={156} stroke={11} color={p.color}>
              <div className="stat-num" style={{ fontSize: 40 }}>{prog}<small>%</small></div>
              <div className="eyebrow" style={{ fontSize: 9 }}>готовность</div>
            </Ring>
            <div className="grow col" style={{ gap: 14, minWidth: 240 }}>
              {p.objective && (
                <div>
                  <div className="eyebrow row" style={{ gap: 6 }}><Target size={12} />Текущая цель</div>
                  <div style={{ fontWeight: 700, fontSize: 17, marginTop: 4 }}>{p.objective}</div>
                  {p.objectiveNote && <div className="mute" style={{ fontSize: 13, marginTop: 2 }}>{p.objectiveNote}</div>}
                </div>
              )}
              <div className="grid g4 keep2" style={{ gap: 10 }}>
                {[['Готово', done, CheckCircle2, 'var(--ok)'], ['В работе', doing, Activity, 'var(--info)'], ['Осталось', open, Target, 'var(--warn)'], ['Часов', fmtHours(projectMs(d, p.id)), Clock, 'var(--gold)']].map(([l, v, I, c]: any) => (
                  <div key={l} style={{ background: 'rgba(0,0,0,.18)', borderRadius: 10, padding: '10px 12px', border: '1px solid var(--line)' }}>
                    <div className="row" style={{ gap: 6, color: c }}><I size={13} /><span className="eyebrow" style={{ fontSize: 9, letterSpacing: '.1em', whiteSpace: 'nowrap' }}>{l}</span></div>
                    <div style={{ font: '700 21px var(--head)', marginTop: 4 }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="sep" style={{ margin: '22px 0 16px' }} />
          <div className="row between" style={{ marginBottom: 12 }}><div className="h2" style={{ fontSize: 13 }}>Дорожная карта</div><span className="mute2" style={{ fontSize: 12 }}>{p.milestones.length} этапов</span></div>
          <div className="col" style={{ gap: 12 }}>
            {p.milestones.map(m => {
              const v = milestoneProgress(d, p, m.id)
              return (
                <div key={m.id} className="row" style={{ gap: 14 }}>
                  <span style={{ width: 10, height: 10, transform: 'rotate(45deg)', border: `1.5px solid ${v >= 100 ? p.color : 'var(--line2)'}`, background: v >= 100 ? p.color : 'transparent', flex: 'none' }} />
                  <span style={{ width: 190, fontWeight: 600, color: v >= 100 ? 'var(--text)' : 'var(--mute)' }} className="hide-m">{m.title}</span>
                  <div className="grow"><div className="mute" style={{ fontSize: 12, marginBottom: 4, display: 'none' }}>{m.title}</div><Bar v={v} color={p.color} /></div>
                  <span className="mono" style={{ width: 42, textAlign: 'right', color: v >= 100 ? p.color : 'var(--mute)' }}>{v}%</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Правая колонка */}
        <div className="col" style={{ gap: 16 }}>
          <Showcase projectId={s.media.some(m => m.projectId === p.id) ? p.id : undefined} />

          <TodayPanel />

          <div className="panel">
            <div className="row" style={{ gap: 18 }}>
              <Ring v={(tMs / goal) * 100} size={92} stroke={8}>
                <div style={{ font: '700 16px var(--head)' }}>{fmtHours(tMs)}</div>
                <div className="mute2" style={{ fontSize: 10 }}>из {fmtHours(goal)}</div>
              </Ring>
              <div className="grow">
                <div className="row" style={{ gap: 6 }}><Flame size={16} color={st.cur ? '#FF9F43' : 'var(--mute2)'} /><b style={{ fontSize: 16 }}>{st.cur} дн. подряд</b><span className="mute2" style={{ fontSize: 12 }}>рекорд {st.best}</span></div>
                {nextTask ? <>
                  <div className="eyebrow" style={{ marginTop: 10 }}>Следующий шаг</div>
                  <div style={{ fontWeight: 600, marginTop: 2, cursor: 'pointer' }} onClick={() => s.go('task', { id: nextTask.id })}>{nextTask.title}</div>
                </> : <div className="mute" style={{ marginTop: 8 }}>Нет открытых задач</div>}
                {!s.focus.running && <button className="btn gold sm" style={{ marginTop: 10 }} onClick={() => { s.startFocus(p.id, nextTask?.id); s.go('focus') }}><Play size={13} />Начать сессию</button>}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Неделя</div><span className="mute2" style={{ fontSize: 12 }}>{fmtHours(week.reduce((a, w) => a + w.ms, 0))}</span></div>
            <div className="bars" style={{ height: 110 }}>
              {week.map((w, k) => (
                <div key={w.key} className={`b${k === 6 ? ' today' : ''}`} title={`${w.key}: ${fmtHours(w.ms)}, задач ${w.done}`}>
                  <i style={{ height: `${(w.ms / maxW) * 100}%` }} />
                  <span className="mute2" style={{ fontSize: 10.5 }}>{['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][parseDay(w.key).getDay()]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid g3" style={{ marginTop: 16 }}>
        <div className="panel">
          <div className="panel-head"><div className="h2 row" style={{ fontSize: 13, gap: 8 }}><Flame size={15} color="#FF7A3D" />Горит</div><button className="btn ghost sm" onClick={() => s.go('board', { view: 'hot' })}>Все</button></div>
          <div className="col" style={{ gap: 8 }}>
            {hot.length ? hot.map(({ t }) => <TaskRow key={t.id} t={t} />) : <Empty icon="Coffee" title="Ничего не горит" text="Отличный момент для важного, но не срочного." />}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>{chars.length ? 'Ростер' : 'Задачи в работе'}</div><button className="btn ghost sm" onClick={() => s.go('project', { id: p.id, tab: chars.length ? 'roster' : 'tasks' })}>Все</button></div>
          {chars.length ? (
            <div className="col" style={{ gap: 10 }}>
              <div className="row between"><span className="mute" style={{ fontSize: 12.5 }}>Готовых героев</span><b className="gold">{chars.filter(c => entityProgress(c) === 100).length} / {Math.max(10, chars.length)}</b></div>
              {chars.slice().sort((a, b) => entityProgress(b) - entityProgress(a)).slice(0, 7).map(c => (
                <div key={c.id} className="row" style={{ gap: 10, cursor: 'pointer' }} onClick={() => s.go('entity', { id: c.id })}>
                  <span style={{ width: 98, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</span>
                  <div className="grow"><Bar v={entityProgress(c)} thin color={p.color} /></div>
                  <span className="mono mute" style={{ fontSize: 11.5, width: 34, textAlign: 'right' }}>{entityProgress(c)}%</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="col" style={{ gap: 8 }}>{pt.filter(t => t.status === 'doing' || t.status === 'todo').slice(0, 6).map(t => <TaskRow key={t.id} t={t} showProject={false} />)}</div>
          )}
        </div>

        <div className="panel">
          <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Последние изменения</div></div>
          <div className="col" style={{ gap: 2 }}>
            {s.activity.slice(0, 9).map(a => {
              const ap = s.projects.find(x => x.id === a.projectId)
              return (
                <div key={a.id} className="row" style={{ gap: 10, padding: '6px 0', alignItems: 'flex-start' }}>
                  <span style={{ color: ap?.color || 'var(--gold)', marginTop: 2 }}><Icon name={a.icon || 'Sparkles'} size={14} /></span>
                  <div className="grow" style={{ fontSize: 13 }}>{a.text}</div>
                  <span className="mute2" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>{ago(a.at)}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', marginTop: 16 }}>
        <div className="panel">
          <div className="panel-head"><div className="h2" style={{ fontSize: 13 }}>Библиотека</div><span className="mute2" style={{ fontSize: 12 }}>всего {fmtHours(totalMs(d))}</span></div>
          {s.projects.map(x => (
            <div key={x.id} className="lib-row" onClick={() => s.go('project', { id: x.id })}>
              <div className="lib-ico" style={{ background: x.color + '18', color: x.color }}><Icon name={x.icon} size={22} /></div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{x.name}</div>
                <div className="row" style={{ gap: 10, marginTop: 5 }}><div style={{ width: 160 }}><Bar v={projectProgress(d, x)} thin color={x.color} /></div><span className="mute2" style={{ fontSize: 11.5 }}>{projectProgress(d, x)}%</span></div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 700 }}>{fmtHours(projectMs(d, x.id))}</div>
                <div className="mute2" style={{ fontSize: 11 }}>за 2 нед. {fmtHours(projectMs(d, x.id, 14))}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="panel gothic" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <Sparkles size={18} className="gold" />
          <div style={{ fontSize: 15, lineHeight: 1.6, marginTop: 10, fontStyle: 'italic', color: '#DCD6C4' }}>{wisdom}</div>
          <div className="sep" />
          <div className="row between"><span className="mute" style={{ fontSize: 12.5 }}>Достижений</span><button className="btn ghost sm" onClick={() => s.go('trophies')}><Trophy size={13} />{Object.keys(s.achievements).length}</button></div>
        </div>
      </div>
    </>
  )
}
