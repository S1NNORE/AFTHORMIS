import { useState } from 'react'
import { ChevronLeft, ChevronRight, ArrowRight, Copy, CalendarClock, Archive, Check } from 'lucide-react'
import { useStore, pickData } from '../store'
import { weekReview, reviewText } from '../insights'
import { Bar, Empty, Seg } from '../components/ui'
import { AiChat } from '../components/AiChat'
import { Icon } from '../components/icons'
import { fmtHours, fmtDate, addDays, dayKey, isoWeek, uid } from '../util'

const MOOD = ['', '😞', '😕', '😐', '🙂', '😄']
const moodEmoji = (m?: number) => m == null ? '—' : MOOD[Math.max(1, Math.min(5, Math.round(m > 5 ? m / 20 : m)))]

function Block({ icon, color, title, children, empty }: { icon: string; color: string; title: string; children?: any; empty?: string }) {
  const has = Array.isArray(children) ? children.some(Boolean) : !!children
  return (
    <div className="panel">
      <div className="row" style={{ gap: 8, marginBottom: 12 }}><Icon name={icon} size={17} color={color} /><div className="h3">{title}</div></div>
      {has ? children : <div className="mute2" style={{ fontSize: 13 }}>{empty}</div>}
    </div>
  )
}

export default function Review() {
  const s = useStore()
  const [off, setOff] = useState(Number(s.params.week || 0))
  const [tab, setTab] = useState<'week' | 'ai'>('week')
  const r = weekReview(pickData(s), off)
  const next = isoWeek(addDays(r.mon, 7))
  const plan = s.getPlan('week', r.key)
  const end = addDays(r.mon, 6)
  const maxP = Math.max(1, ...r.byProject.map(x => x.ms))
  const [copied, setCopied] = useState(false)

  const carry = (ids?: string[]) => {
    const goals = r.unfinished.filter(g => !ids || ids.includes(g.id))
    s.updatePlan('week', next, p => { for (const g of goals) if (!p.goals.some(x => x.text === g.text)) p.goals.push({ id: uid(), text: g.text, done: false, projectId: g.projectId }) })
    s.log(`Перенёс на следующую неделю целей: ${goals.length}`, undefined, 'ArrowRight')
  }

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Разбор недели · {fmtDate(dayKey(r.mon))} — {fmtDate(dayKey(end))}</div><div className="h1" style={{ marginTop: 6 }}>{off === 0 ? 'Эта неделя' : off === -1 ? 'Прошлая неделя' : `Неделя ${r.key.split('-W')[1]}`}</div></div>
        <div className="row">
          <button className="btn sm" onClick={() => setOff(off - 1)}><ChevronLeft size={15} /></button>
          <button className="btn sm" disabled={off >= 0} onClick={() => setOff(off + 1)}><ChevronRight size={15} /></button>
          <Seg value={tab} onChange={setTab} options={[['week', 'Разбор'], ['ai', 'Обсудить с ИИ']]} />
        </div>
      </div>

      {tab === 'ai' ? <AiChat section="review" /> : <>
        <div className="grid g4 keep2" style={{ marginBottom: 18 }}>
          {[
            ['Hourglass', 'Работа', fmtHours(r.totalMs), `${r.activeDays}/7 активных дней`],
            ['CheckCircle2', 'Закрыто', String(r.done.length + r.charsDone.length), `задач и пунктов`],
            ['Heart', 'Настроение', moodEmoji(r.avgMood), r.sleepAvg ? `сон ${r.sleepAvg.toFixed(1)} ч` : `${r.J.length} записей`],
            ['Dumbbell', 'Тело и отдых', `${r.workouts.length} трен.`, `досуг ${Math.round(r.funMin / 60)} ч · идей ${r.ideas}`],
          ].map(([ic, l, v, sub]) => (
            <div key={l} className="panel" style={{ padding: 16 }}>
              <div className="row mute" style={{ gap: 6, fontSize: 12 }}><Icon name={ic} size={14} />{l}</div>
              <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>{v}</div>
              <div className="mute2" style={{ fontSize: 12 }}>{sub}</div>
            </div>
          ))}
        </div>

        <div className="grid g2">
          <Block icon="Hourglass" color="#D4AF37" title="Куда ушло время" empty="Сессий фокуса не было">
            {r.byProject.length > 0 && <div className="col" style={{ gap: 10 }}>{r.byProject.map(x => (
              <div key={x.p.id}>
                <div className="row" style={{ fontSize: 13, marginBottom: 4 }}><span style={{ fontWeight: 700, color: x.p.color }}>{x.p.name}</span><span className="grow" /><span className="mono">{fmtHours(x.ms)}</span><span className="mute2" style={{ width: 70, textAlign: 'right' }}>{x.done} задач</span></div>
                <Bar v={(x.ms / maxP) * 100} color={x.p.color} thin />
              </div>))}
              {r.breakMs > 0 && <div className="mute2" style={{ fontSize: 12 }}>Перерывы и простой: {fmtHours(r.breakMs)}</div>}
            </div>}
          </Block>

          <Block icon="Rocket" color="#5FD3A3" title="Что продвинулось" empty="Ничего не закрыто — и это тоже информация. Что помешало?">
            {(r.done.length + r.charsDone.length) > 0 && <div className="col" style={{ gap: 5 }}>
              {r.done.slice(0, 14).map(t => <div key={t.id} className="row" style={{ gap: 8, fontSize: 13, cursor: 'pointer' }} onClick={() => s.go('task', { id: t.id })}><Check size={13} color="var(--ok)" />{t.title}<span className="mute2" style={{ fontSize: 11 }}>{t.category}</span></div>)}
              {r.charsDone.slice(0, 8).map(x => <div key={x} className="row" style={{ gap: 8, fontSize: 13 }}><Check size={13} color="var(--ok)" />{x}</div>)}
              {r.done.length > 14 && <div className="mute2" style={{ fontSize: 12 }}>и ещё {r.done.length - 14}</div>}
            </div>}
          </Block>

          <Block icon="CalendarClock" color="#FF9F43" title="Что постоянно откладывается" empty="Ничего не залипло — отлично">
            {r.postponed.length > 0 && <div className="col" style={{ gap: 8 }}>{r.postponed.map(({ t, why }) => (
              <div key={t.id} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <div className="grow" style={{ cursor: 'pointer' }} onClick={() => s.go('task', { id: t.id })}><div style={{ fontSize: 13, fontWeight: 600 }}>{t.title}</div><div className="mute2" style={{ fontSize: 11.5 }}>{why.join(' · ')}</div></div>
                <button className="btn sm" title="Перенести на следующую неделю" onClick={() => s.updateTask(t.id, { due: dayKey(addDays(r.mon, 7 + 4)) }, `Срок: перенесено в разборе недели`)}><CalendarClock size={13} /></button>
                <button className="btn sm" title="Честно отложить в бэклог" onClick={() => s.updateTask(t.id, { status: 'backlog', due: undefined }, 'Отложено в бэклог в разборе недели')}><Archive size={13} /></button>
              </div>))}
              <div className="mute2" style={{ fontSize: 12 }}>Если задача переносится 3+ раза — она слишком большая или не нужна. Разбей её или убери в бэклог.</div>
            </div>}
          </Block>

          <Block icon="Sparkles" color="#F1D27A" title="Что приносило удовольствие" empty="Отмечай благодарности в дневнике и вайб у просмотренного — здесь соберётся хорошее">
            {r.joys.length > 0 && <div className="row wrap" style={{ gap: 6 }}>{r.joys.slice(0, 16).map((j, i) => <span key={i} className="tag" style={{ fontSize: 12.5, padding: '5px 10px' }}>{j}</span>)}</div>}
          </Block>

          <Block icon="Mountain" color="#FF5C5C" title="Что мешало" empty="Проблем в дневнике не записано">
            {r.problems.length > 0 && <div className="col" style={{ gap: 5 }}>{r.problems.slice(0, 10).map((p, i) => <div key={i} style={{ fontSize: 13 }}><span className="mute2" style={{ fontSize: 11, marginRight: 6 }}>{fmtDate(p.date)}</span>{p.text}</div>)}</div>}
            {(r.bestDay || r.worstDay) && r.J.length > 1 && <div className="mute2" style={{ fontSize: 12, marginTop: 10 }}>Лучший день: {fmtDate(r.bestDay!.date)} {moodEmoji(r.bestDay!.mood)} · тяжёлый: {fmtDate(r.worstDay!.date)} {moodEmoji(r.worstDay!.mood)}</div>}
          </Block>

          <Block icon="Flag" color="#4FA8FF" title="Цели недели" empty="Целей на эту неделю не было — поставь их в «Планах»">
            {r.plan && r.plan.goals.length > 0 && <div className="col" style={{ gap: 6 }}>
              {r.plan.goals.map(g => <div key={g.id} className="row" style={{ gap: 8, fontSize: 13, opacity: g.done ? .6 : 1 }}>{g.done ? <Check size={13} color="var(--ok)" /> : <span style={{ width: 13, height: 13, border: '1.5px solid var(--mute2)', borderRadius: 4 }} />}<span className="grow" style={{ textDecoration: g.done ? 'line-through' : undefined }}>{g.text}</span>
                {!g.done && <button className="btn sm" title="Перенести на следующую неделю" onClick={() => carry([g.id])}><ArrowRight size={12} /></button>}</div>)}
              {r.unfinished.length > 1 && <button className="btn sm" style={{ alignSelf: 'flex-start', marginTop: 4 }} onClick={() => carry()}><ArrowRight size={13} />Перенести все незакрытые ({r.unfinished.length})</button>}
            </div>}
          </Block>
        </div>

        <div className="panel" style={{ marginTop: 18 }}>
          <div className="row" style={{ marginBottom: 10 }}><Icon name="NotebookPen" size={17} className="gold" /><div className="h3">Мой вывод</div><span className="grow" />
            {[1, 2, 3, 4, 5].map(n => <span key={n} style={{ cursor: 'pointer', fontSize: 20, opacity: (plan.rating || 0) >= n ? 1 : .25 }} onClick={() => s.updatePlan('week', r.key, p => { p.rating = n })}>★</span>)}</div>
          <textarea className="textarea" rows={4} defaultValue={plan.result} key={r.key} placeholder={'Что получилось? Что изменю на следующей неделе? Одна вещь, которую точно сделаю…'} onBlur={e => s.updatePlan('week', r.key, p => { p.result = e.target.value })} />
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn sm" onClick={() => { navigator.clipboard.writeText(reviewText({ ...r, plan: s.getPlan('week', r.key) })); setCopied(true); setTimeout(() => setCopied(false), 1500) }}><Copy size={13} />{copied ? 'Скопировано' : 'Скопировать для Claude / Obsidian'}</button>
            <button className="btn sm" onClick={() => s.go('plans', { scope: 'week' })}><Icon name="Map" size={13} />Планы на следующую неделю</button>
          </div>
        </div>
      </>}
      {!r.J.length && !r.totalMs && !r.done.length && tab === 'week' && <div style={{ marginTop: 18 }}><Empty icon="ClipboardCheck" title="Неделя пока пустая" text="Разбор собирается сам из фокус-сессий, задач, дневника, тренировок и досуга." /></div>}
    </>
  )
}
