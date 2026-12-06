import { useState } from 'react'
import { Brain, Moon, Sunrise, Zap, HeartPulse, AlertTriangle, BookMarked, Quote } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Seg, Bar, Empty } from '../components/ui'
import { Diary } from './Journal'
import SelfChats from './SelfChats'
import { AiChat } from '../components/AiChat'
import { dayKey, addDays, parseDay, monthName, fmtDate, monthKey } from '../util'

const moodColor = (m: number) => m >= 80 ? '#D4AF37' : m >= 65 ? '#5FD3A3' : m >= 50 ? '#9B7BFF' : m >= 35 ? '#5B6BFF' : '#FF5C5C'
const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : undefined)

function Overview() {
  const s = useStore()
  const d = pickData(s)
  const [range, setRange] = useState<'7' | '30' | '90'>('30')
  const days = +range
  const from = dayKey(addDays(new Date(), -days + 1))
  const J = d.journal.filter(j => j.date >= from).sort((a, b) => a.date.localeCompare(b.date))
  const m = {
    mood: avg(J.map(j => j.mood)), wake: avg(J.map(j => j.wakeMood).filter((x): x is number => x != null)),
    energy: avg(J.map(j => j.energy).filter((x): x is number => x != null)), desire: avg(J.map(j => j.workDesire).filter((x): x is number => x != null)),
    rating: (() => { const r = J.map(j => j.dayRating).filter((x): x is number => x != null); return r.length ? (r.reduce((a, b) => a + b, 0) / r.length).toFixed(1) : undefined })(),
    sleep: (() => { const r = J.map(j => j.sleepHours).filter((x): x is number => x != null); return r.length ? (r.reduce((a, b) => a + b, 0) / r.length).toFixed(1) : undefined })(),
  }
  const goodSleep = avg(J.filter(j => (j.sleepHours || 0) >= 7).map(j => j.mood)), badSleep = avg(J.filter(j => j.sleepHours != null && j.sleepHours < 7).map(j => j.mood))
  const workByDay = new Map<string, number>(); for (const x of d.sessions) workByDay.set(dayKey(x.start), (workByDay.get(dayKey(x.start)) || 0) + x.activeMs)
  const workedMood = avg(J.filter(j => (workByDay.get(j.date) || 0) > 36e5).map(j => j.mood)), restMood = avg(J.filter(j => (workByDay.get(j.date) || 0) <= 36e5).map(j => j.mood))
  const byWd = Array.from({ length: 7 }, (_, w) => avg(J.filter(j => (parseDay(j.date).getDay() + 6) % 7 === w).map(j => j.mood)))
  const last5 = d.journal.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const low = last5.length >= 4 && (avg(last5.map(j => j.mood)) || 100) < 40
  const writeDays = J.length
  const cells = Array.from({ length: 91 }, (_, i) => dayKey(addDays(new Date(), -90 + i)))
  const words = d.journal.filter(j => j.wordOfDay).sort((a, b) => b.date.localeCompare(a.date))
  const pts = J.map(j => j.mood)

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="row between"><Seg value={range} onChange={setRange} options={[['7', '7 дней'], ['30', '30 дней'], ['90', '90 дней']]} /><span className="mute" style={{ fontSize: 13 }}>Записей: <b className="gold">{writeDays}</b> из {days} дней</span></div>
      {low && (
        <div className="panel row" style={{ gap: 14, borderColor: '#9B7BFF88', background: 'linear-gradient(90deg, rgba(155,123,255,.12), transparent)' }}>
          <AlertTriangle size={20} color="#B9A4FF" />
          <div className="grow"><b>Последние дни были тяжёлыми.</b><div className="mute" style={{ fontSize: 13, marginTop: 2 }}>Это нормально, такое бывает. Попробуй снизить нагрузку, выспаться и поговорить с кем-то из близких. Если тяжело долго — стоит обратиться к специалисту, это сила, а не слабость.</div></div>
        </div>
      )}
      <div className="grid g4">
        {[['Настроение', m.mood, HeartPulse, '/100'], ['Оценка дня', m.rating, Brain, '/10'], ['Как просыпался', m.wake, Sunrise, '/100'], ['Сон', m.sleep, Moon, ' ч'], ['Энергия', m.energy, Zap, '/100'], ['Желание работать', m.desire, Zap, '/100']].map(([l, v, I, u]: any) => (
          <div key={l} className="panel"><div className="row" style={{ gap: 7, color: typeof v === 'number' ? moodColor(v) : 'var(--mute)' }}><I size={15} /><span className="eyebrow">{l}</span></div><div className="stat-num" style={{ marginTop: 10 }}>{v ?? '—'}<small>{v != null ? u : ''}</small></div></div>
        ))}
      </div>
      <div className="grid g2">
        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Настроение по дням</div>
          {pts.length > 1 ? (
            <svg viewBox={`0 0 ${(pts.length - 1) * 20} 100`} preserveAspectRatio="none" style={{ width: '100%', height: 150 }}>
              <defs><linearGradient id="mm" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--gold)" stopOpacity=".35" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></linearGradient></defs>
              <path d={`M0,100 ${pts.map((v, i) => `L${i * 20},${100 - v}`).join(' ')} L${(pts.length - 1) * 20},100Z`} fill="url(#mm)" />
              <path d={pts.map((v, i) => `${i ? 'L' : 'M'}${i * 20},${100 - v}`).join(' ')} fill="none" stroke="var(--gold)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
          ) : <div className="mute2" style={{ fontSize: 13 }}>Нужно хотя бы две записи.</div>}
          <div className="h2" style={{ fontSize: 12, margin: '14px 0 8px' }}>По дням недели</div>
          <div className="bars" style={{ height: 80 }}>{byWd.map((v, i) => <div key={i} className="b" title={v != null ? String(v) : '—'}><i style={{ height: `${v || 0}%`, background: v != null ? moodColor(v) : undefined }} /><span className="mute2" style={{ fontSize: 10 }}>{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i]}</span></div>)}</div>
        </div>
        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Что влияет на настроение</div>
          {[['Сон 7+ часов', goodSleep, 'Сон меньше 7', badSleep], ['Работал больше часа', workedMood, 'Отдыхал', restMood]].map(([a, av, b, bv]: any) => (
            <div key={a} style={{ marginBottom: 16 }}>
              <div className="row between" style={{ fontSize: 13 }}><span>{a}</span><b style={{ color: av != null ? moodColor(av) : undefined }}>{av ?? '—'}</b></div><Bar v={av || 0} thin color={av != null ? moodColor(av) : undefined} />
              <div className="row between" style={{ fontSize: 13, marginTop: 6 }}><span>{b}</span><b style={{ color: bv != null ? moodColor(bv) : undefined }}>{bv ?? '—'}</b></div><Bar v={bv || 0} thin color={bv != null ? moodColor(bv) : undefined} />
            </div>
          ))}
          <div className="mute2" style={{ fontSize: 12 }}>Средний балл настроения в такие дни. Чем больше записей — тем точнее.</div>
        </div>
      </div>
      <div className="panel">
        <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>90 дней настроения</div>
        <div className="heatmap" style={{ gridTemplateRows: 'repeat(7, 14px)' }}>{cells.map(k => { const j = d.journal.find(x => x.date === k); return <i key={k} title={`${k}: ${j ? j.mood : '—'}`} style={{ width: 14, height: 14, background: j ? moodColor(j.mood) : undefined, opacity: j ? 0.35 + j.mood / 160 : 1, cursor: 'pointer' }} onClick={() => s.go('mind', { tab: 'diary', date: k })} /> })}</div>
      </div>
      {words.length > 0 && <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 10 }}>Слова дней</div><div className="row wrap" style={{ gap: 8 }}>{words.slice(0, 40).map(j => <span key={j.id} className="tag" style={{ fontSize: 12.5, padding: '4px 10px', color: moodColor(j.mood), borderColor: moodColor(j.mood) + '55' }} title={j.date}>{j.wordOfDay}</span>)}</div></div>}
    </div>
  )
}

function Words() {
  const s = useStore()
  const w = s.settings.words || {}
  const setW = (k: string, v: string) => s.setSettings({ words: { ...w, [k]: v } })
  const [year, setYear] = useState(new Date().getFullYear())
  const mk = monthKey()
  const today = s.journal.find(j => j.date === dayKey())
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="grid g3">
        <div className="panel gothic" style={{ textAlign: 'center', padding: 26 }}><div className="eyebrow">Слово дня</div>
          <input className="h1" style={{ background: 'none', border: 0, outline: 'none', textAlign: 'center', width: '100%', marginTop: 10, fontSize: 28 }} placeholder="…" value={today?.wordOfDay || ''} onChange={e => s.upsertJournal({ ...(today || {}), date: dayKey(), wordOfDay: e.target.value })} />
          <div className="mute2" style={{ fontSize: 12 }}>{fmtDate(dayKey())}</div></div>
        <div className="panel gothic" style={{ textAlign: 'center', padding: 26 }}><div className="eyebrow">Слово месяца</div>
          <input className="h1" style={{ background: 'none', border: 0, outline: 'none', textAlign: 'center', width: '100%', marginTop: 10, fontSize: 28 }} placeholder="…" value={w[mk] || ''} onChange={e => setW(mk, e.target.value)} />
          <div className="mute2" style={{ fontSize: 12 }}>{monthName(new Date().getMonth())}</div></div>
        <div className="panel gothic" style={{ textAlign: 'center', padding: 26, borderColor: 'var(--gold)' }}><div className="eyebrow">Слово года</div>
          <input className="h1 gold" style={{ background: 'none', border: 0, outline: 'none', textAlign: 'center', width: '100%', marginTop: 10, fontSize: 32 }} placeholder="…" value={w[String(new Date().getFullYear())] || ''} onChange={e => setW(String(new Date().getFullYear()), e.target.value)} />
          <div className="mute2" style={{ fontSize: 12 }}>{new Date().getFullYear()}</div></div>
      </div>
      <div className="panel">
        <div className="row between" style={{ marginBottom: 14 }}><div className="h2" style={{ fontSize: 13 }}>{year}: {w[String(year)] || 'слово года не выбрано'}</div><div className="row"><button className="btn sm" onClick={() => setYear(year - 1)}>‹</button><button className="btn sm" onClick={() => setYear(year + 1)}>›</button></div></div>
        <div className="grid g4">
          {Array.from({ length: 12 }, (_, i) => {
            const k = `${year}-${String(i + 1).padStart(2, '0')}`
            const dw = s.journal.filter(j => j.date.startsWith(k) && j.wordOfDay)
            return (
              <div key={k} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--bg2)' }}>
                <div className="eyebrow">{monthName(i)}</div>
                <input style={{ background: 'none', border: 0, outline: 'none', font: '700 17px var(--head)', color: 'var(--gold2)', width: '100%', marginTop: 4 }} placeholder="слово месяца" value={w[k] || ''} onChange={e => setW(k, e.target.value)} />
                <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>{dw.slice(0, 8).map(j => <span key={j.id} className="mute2" style={{ fontSize: 11 }}>{j.wordOfDay}</span>)}</div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function Mind() {
  const s = useStore()
  const tab = s.params.tab || (s.route === 'journal' ? 'diary' : 'overview')
  const T: Record<string, string> = { overview: 'Ментальное состояние', diary: 'Ежедневник', chats: 'Диалоги с собой', words: 'Слова дня, месяца и года', memory: 'Память', ai: 'Поговорить' }
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Рассуждения и ментальное состояние</div><div className="h1" style={{ marginTop: 6 }}>{T[tab]}</div></div>
        <Seg value={tab} onChange={v => s.go('mind', { tab: v })} options={[['overview', 'Состояние'], ['diary', 'Ежедневник'], ['chats', 'Диалоги'], ['words', 'Слова'], ['memory', 'Память'], ['ai', 'ИИ']]} />
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'diary' && <Diary />}
      {tab === 'chats' && <SelfChats />}
      {tab === 'words' && <Words />}
      {tab === 'memory' && <Memories />}
      {tab === 'ai' && <AiChat section="mind" />}
    </>
  )
}

function Memories() {
  const s = useStore()
  const list = s.memories.slice().sort((a, b) => b.date.localeCompare(a.date))
  if (!list.length) return <Empty icon="BookMarked" title="Воспоминаний пока нет" text="Открой прошедшее событие в расписании → «Итог и мысли»." action={<button className="btn" onClick={() => s.go('schedule')}><BookMarked size={14} />К расписанию</button>} />
  return (
    <div className="col" style={{ gap: 12 }}>
      {list.map(m => <div key={m.id} className="panel"><div className="row between"><div><div className="eyebrow">{fmtDate(m.date)}</div><b style={{ fontSize: 16 }}>{m.title}</b></div><span className="gold">{'★'.repeat(m.rating || 0)}</span></div>{m.summary && <div style={{ marginTop: 6 }}>{m.summary}</div>}{m.thoughts && <div className="mute row" style={{ marginTop: 6, gap: 6, fontStyle: 'italic' }}><Quote size={12} />{m.thoughts}</div>}</div>)}
    </div>
  )
}


