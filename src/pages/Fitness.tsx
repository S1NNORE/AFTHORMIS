import { useEffect, useMemo, useState } from 'react'
import { Plus, X, Dumbbell, Home, Trees, Droplets, Flame, Trophy, Play, Square, Search, Check, Camera, Trash2, Bot, Globe, Timer, ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore, pickData } from '../store'
import { Seg, Modal, Empty, Ring, Bar, Thumb, Portal } from '../components/ui'
import { AiChat } from '../components/AiChat'
import type { Exercise, Place, Workout, WorkoutEx, WSet, Program, FoodItem, Meal, PR, FitnessSettings } from '../types'
import { BASE_EXERCISES, BASE_FOODS, EQUIPMENT, MUSCLES, WORKOUT_TYPES, searchOpenFood, e1rm, dailyKcal } from '../fitness-data'
import { uid, dayKey, addDays, fmtDate, parseDay, fmtClock } from '../util'
import { defaultFitness } from '../assistant'
import { uploadFiles } from './Gallery'

const PLACE: Record<Place, { label: string; icon: any }> = { gym: { label: 'В зале', icon: Dumbbell }, home: { label: 'Дома', icon: Home }, outside: { label: 'На улице', icon: Trees } }
const MEAL = { breakfast: 'Завтрак', lunch: 'Обед', dinner: 'Ужин', snack: 'Перекус' } as const

function useFit(): FitnessSettings { return { ...defaultFitness(), ...useStore(s => s.settings.fitness) } }
function allExercises(custom: Exercise[]) { return [...custom, ...BASE_EXERCISES] }

function PlacePick({ value, onChange }: { value: Place; onChange: (p: Place) => void }) {
  return <div className="row" style={{ gap: 8 }}>{(Object.keys(PLACE) as Place[]).map(p => { const P = PLACE[p]; return (
    <button key={p} className="btn" onClick={() => onChange(p)} style={{ flex: 1, padding: '12px 8px', flexDirection: 'column', gap: 6, ...(value === p ? { borderColor: 'var(--gold)', background: 'var(--gold-dim)', color: 'var(--gold2)' } : {}) }}><P.icon size={20} />{P.label}</button>
  ) })}</div>
}

/* ---------------- Рекорды ---------------- */
function bestOf(ex: WorkoutEx): { value: number; unit: PR['unit'] } | null {
  const sets = ex.sets.filter(s => s.done !== false)
  const w = Math.max(0, ...sets.map(s => s.weight || 0))
  if (w > 0) return { value: w, unit: 'kg' }
  const r = Math.max(0, ...sets.map(s => s.reps || 0)); if (r > 0) return { value: r, unit: 'reps' }
  const t = Math.max(0, ...sets.map(s => s.sec || 0)); if (t > 0) return { value: t, unit: 'sec' }
  const k = Math.max(0, ...sets.map(s => s.km || 0)); if (k > 0) return { value: k, unit: 'km' }
  return null
}
export function detectPRs(w: Workout, prev: Workout[]): PR[] {
  const out: PR[] = []
  for (const ex of w.exercises) {
    const b = bestOf(ex); if (!b) continue
    let old = 0
    for (const p of prev) for (const e of p.exercises) if ((e.exId === ex.exId && ex.exId !== 'custom') || e.name === ex.name) { const pb = bestOf(e); if (pb && pb.unit === b.unit) old = Math.max(old, pb.value) }
    if (old > 0 && b.value > old) out.push({ id: uid(), exId: ex.exId, name: ex.name, date: w.date, value: b.value, unit: b.unit, prev: old, story: '', workoutId: w.id })
  }
  return out
}
const unitLabel = { kg: 'кг', reps: 'повт.', sec: 'сек', km: 'км', '1rm': 'кг (1ПМ)' }

/* ---------------- Тренировка (живой журнал) ---------------- */
function ExercisePicker({ place, onPick, onClose }: { place: Place; onPick: (e: Exercise) => void; onClose: () => void }) {
  const s = useStore()
  const fit = useFit()
  const [q, setQ] = useState(''), [mus, setMus] = useState(''), [onlyInv, setOnlyInv] = useState(place === 'home')
  const list = allExercises(s.exercises).filter(e => (!q || (e.name + ' ' + (e.en || '')).toLowerCase().includes(q.toLowerCase())) && (!mus || e.muscles.includes(mus)) && (place === 'gym' || e.places.includes(place)) && (!onlyInv || e.equipment.every(x => fit.inventory.includes(x))))
  return (
    <Modal title="Добавить упражнение" onClose={onClose}>
      <div className="row"><input className="input" autoFocus placeholder="Поиск: присед, жим, планка…" value={q} onChange={e => setQ(e.target.value)} />{place === 'home' && <label className="row" style={{ gap: 6, fontSize: 12.5, whiteSpace: 'nowrap' }}><input type="checkbox" checked={onlyInv} onChange={e => setOnlyInv(e.target.checked)} style={{ accentColor: 'var(--gold)' }} />мой инвентарь</label>}</div>
      <div className="row wrap" style={{ gap: 5, margin: '10px 0' }}>{MUSCLES.map(m => <span key={m} className={`pick${mus === m ? ' on' : ''}`} onClick={() => setMus(mus === m ? '' : m)}>{m}</span>)}</div>
      <div className="col" style={{ gap: 4, maxHeight: '48vh', overflowY: 'auto' }}>
        {list.map(e => <div key={e.id} className="nav-item" onClick={() => onPick(e)}><div className="grow"><b>{e.name}</b><div className="mute2" style={{ fontSize: 11.5 }}>{e.muscles.join(', ')} · {e.equipment.map(x => EQUIPMENT.find(q => q.id === x)?.name).join(', ')}</div></div></div>)}
        {!list.length && <div className="mute2" style={{ padding: 12 }}>Ничего не найдено. Добавь своё упражнение во вкладке «Упражнения».</div>}
      </div>
    </Modal>
  )
}

function WorkoutLogger({ init, onClose }: { init: Partial<Workout>; onClose: () => void }) {
  const s = useStore()
  const [w, setW] = useState<Workout>({ id: uid(), date: dayKey(), start: Date.now(), minutes: 0, place: s.settings.fitness?.defaultPlace || 'gym', type: 'Силовая', exercises: [], note: '', createdAt: Date.now(), ...init })
  const [pick, setPick] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const ex = allExercises(s.exercises)
  const setSet = (i: number, j: number, p: Partial<WSet>) => setW({ ...w, exercises: w.exercises.map((e, k) => k !== i ? e : { ...e, sets: e.sets.map((z, q) => q === j ? { ...z, ...p } : z) }) })
  const lastFor = (e: WorkoutEx) => s.workouts.slice().sort((a, b) => b.date.localeCompare(a.date)).flatMap(x => x.exercises).find(x => x.exId === e.exId || x.name === e.name)
  const finish = () => {
    const minutes = w.minutes || Math.max(1, Math.round((Date.now() - (w.start || Date.now())) / 60000))
    const done: Workout = { ...w, minutes, exercises: w.exercises.filter(e => e.sets.length) }
    const prs = detectPRs(done, s.workouts.filter(x => x.id !== done.id))
    if (s.workouts.some(x => x.id === done.id)) s.patch('workouts', done.id, done); else s.put('workouts', done)
    for (const p of prs) s.put('prs', p)
    s.log(`Тренировка: ${done.type}, ${minutes} мин`, undefined, 'Dumbbell')
    if (prs.length) s.toast({ title: `🏆 Новых рекордов: ${prs.length}!`, text: prs.map(p => `${p.name}: ${p.value} ${unitLabel[p.unit]} (было ${p.prev})`).join(' · '), icon: 'Trophy', kind: 'ach' })
    else s.toast({ title: 'Тренировка сохранена', text: `${minutes} мин · ${done.exercises.length} упражнений`, icon: 'Dumbbell' })
    onClose()
  }
  return (
    <Portal><div className="overlay" style={{ placeItems: 'start center' }}>
      <div className="modal wide">
        <div className="modal-head">
          <div className="row" style={{ gap: 12 }}><Timer size={18} className="gold" /><span className="mono gold" style={{ fontSize: 22 }}>{fmtClock(now - (w.start || now))}</span><span className="h2" style={{ fontSize: 13 }}>{w.type}</span></div>
          <button className="btn ghost icon" onClick={() => confirm('Выйти без сохранения?') && onClose()}><X size={18} /></button>
        </div>
        <div className="modal-body col" style={{ gap: 14 }}>
          <PlacePick value={w.place} onChange={p => setW({ ...w, place: p })} />
          <div className="row wrap" style={{ gap: 6 }}>{WORKOUT_TYPES.map(t => <span key={t} className={`pick${w.type === t ? ' on' : ''}`} onClick={() => setW({ ...w, type: t })}>{t}</span>)}</div>
          {w.exercises.map((e, i) => {
            const meta = ex.find(x => x.id === e.exId)
            const unit = meta?.unit || 'reps'
            const last = lastFor(e)
            return (
              <div key={i} className="panel" style={{ padding: 14 }}>
                <div className="row between"><div><b style={{ fontSize: 15 }}>{e.name}</b>{meta?.tips && <div className="mute2" style={{ fontSize: 12 }}>{meta.tips}</div>}{last && <div className="mute2" style={{ fontSize: 11.5 }}>прошлый раз: {last.sets.map(z => z.weight ? `${z.weight}×${z.reps}` : z.reps || (z.sec ? z.sec + 'с' : z.km + 'км')).join(', ')}</div>}</div>
                  <button className="btn ghost icon sm" onClick={() => setW({ ...w, exercises: w.exercises.filter((_, k) => k !== i) })}><Trash2 size={13} /></button></div>
                <div className="col" style={{ gap: 6, marginTop: 10 }}>
                  {e.sets.map((z, j) => (
                    <div key={j} className="row" style={{ gap: 8 }}>
                      <span className="mono mute2" style={{ width: 22 }}>{j + 1}</span>
                      {unit === 'reps' && <><input type="number" className="input" style={{ width: 90 }} placeholder="кг" value={z.weight ?? ''} onChange={x => setSet(i, j, { weight: x.target.value ? +x.target.value : undefined })} /><span className="mute2">×</span><input type="number" className="input" style={{ width: 80 }} placeholder="повт." value={z.reps ?? ''} onChange={x => setSet(i, j, { reps: x.target.value ? +x.target.value : undefined })} /></>}
                      {unit === 'time' && <input type="number" className="input" style={{ width: 110 }} placeholder="секунд" value={z.sec ?? ''} onChange={x => setSet(i, j, { sec: x.target.value ? +x.target.value : undefined })} />}
                      {unit === 'distance' && <><input type="number" step="0.1" className="input" style={{ width: 100 }} placeholder="км" value={z.km ?? ''} onChange={x => setSet(i, j, { km: x.target.value ? +x.target.value : undefined })} /><input type="number" className="input" style={{ width: 100 }} placeholder="мин" value={z.sec ? z.sec / 60 : ''} onChange={x => setSet(i, j, { sec: x.target.value ? +x.target.value * 60 : undefined })} /></>}
                      <button className={`btn sm${z.done ? ' gold' : ''}`} onClick={() => setSet(i, j, { done: !z.done })}><Check size={13} /></button>
                      {z.weight && z.reps ? <span className="mute2" style={{ fontSize: 11 }}>≈1ПМ {e1rm(z.weight, z.reps)}</span> : null}
                    </div>
                  ))}
                  <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setW({ ...w, exercises: w.exercises.map((x, k) => k !== i ? x : { ...x, sets: [...x.sets, { ...(x.sets[x.sets.length - 1] || {}), done: false }] }) })}><Plus size={12} />подход</button>
                </div>
              </div>
            )
          })}
          <button className="btn" onClick={() => setPick(true)}><Plus size={14} />Упражнение</button>
          <div className="grid g3">
            <label className="field"><span>Длительность, мин (пусто — по таймеру)</span><input type="number" className="input" value={w.minutes || ''} onChange={e => setW({ ...w, minutes: +e.target.value || 0 })} /></label>
            <label className="field"><span>Дата</span><input type="date" className="input" value={w.date} onChange={e => setW({ ...w, date: e.target.value })} /></label>
            <div className="field"><span>Самочувствие</span><div className="row" style={{ gap: 4 }}>{[1, 2, 3, 4, 5].map(n => <button key={n} className={`btn sm${w.feel === n ? ' gold' : ''}`} onClick={() => setW({ ...w, feel: n })}>{['😵', '😕', '😐', '🙂', '🔥'][n - 1]}</button>)}</div></div>
          </div>
          <label className="field"><span>Заметка</span><textarea className="textarea" rows={2} value={w.note} onChange={e => setW({ ...w, note: e.target.value })} placeholder="Как прошло, техника, что чувствовал" /></label>
        </div>
        <div className="modal-foot"><button className="btn gold" onClick={finish}><Square size={14} />Завершить и сохранить</button></div>
      </div>
      {pick && <ExercisePicker place={w.place} onClose={() => setPick(false)} onPick={e => { setW({ ...w, exercises: [...w.exercises, { exId: e.id, name: e.name, sets: [{}] }] }); setPick(false) }} />}
    </div></Portal>
  )
}

/* ---------------- Сегодня ---------------- */
function Today({ start }: { start: (w: Partial<Workout>) => void }) {
  const s = useStore()
  const d = pickData(s)
  const fit = useFit()
  const k = dayKey()
  const meals = s.meals.filter(m => m.date === k)
  const sum = (f: 'kcal' | 'p' | 'f' | 'c') => Math.round(meals.reduce((a, m) => a + m[f], 0))
  const water = s.water.filter(w => w.date === k).reduce((a, w) => a + w.ml, 0)
  const p = s.settings.profile
  const lastW = s.body.slice().sort((a, b) => b.date.localeCompare(a.date)).find(b => b.weight)?.weight
  const age = p?.birthDate ? Math.floor((Date.now() - +new Date(p.birthDate)) / 3.15576e10) : undefined
  const kcalGoal = fit.kcalGoal || dailyKcal(p?.sex, lastW, p?.heightCm, age, p?.activityLevel, p?.fitnessGoal)
  const monday = dayKey(addDays(new Date(), -((new Date().getDay() + 6) % 7)))
  const week = s.workouts.filter(w => w.date >= monday)
  const weekMin = week.reduce((a, w) => a + w.minutes, 0)
  const todayW = s.workouts.filter(w => w.date === k)
  const prog = s.programs.find(x => x.active)
  const lastPR = s.prs.slice().sort((a, b) => b.date.localeCompare(a.date))[0]
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="grid g3">
        <div className="panel row" style={{ gap: 18 }}>
          <Ring v={kcalGoal ? (sum('kcal') / kcalGoal) * 100 : 0} size={110} stroke={9} color="#FF9F43"><div style={{ font: '700 22px var(--head)' }}>{sum('kcal')}</div><div className="mute2" style={{ fontSize: 10 }}>из {kcalGoal || '?'} ккал</div></Ring>
          {fit.trackMacros && <div className="col grow" style={{ gap: 8 }}>
            {([['Белки', 'p', fit.proteinGoal, '#5FD3A3'], ['Жиры', 'f', fit.fatGoal, '#FFD166'], ['Углеводы', 'c', fit.carbGoal, '#4FA8FF']] as const).map(([l, f, g, c]) => <div key={f}><div className="row between" style={{ fontSize: 12 }}><span>{l}</span><span className="mono">{sum(f)}{g ? ` / ${g}` : ''} г</span></div><Bar v={g ? (sum(f) / g) * 100 : 0} thin color={c} /></div>)}
          </div>}
        </div>
        <div className="panel">
          <div className="row between"><span className="eyebrow row" style={{ gap: 6 }}><Droplets size={13} color="#4FA8FF" />Вода</span><b className="mono">{water} / {fit.waterGoal} мл</b></div>
          <div className="row" style={{ gap: 4, margin: '12px 0' }}>{Array.from({ length: Math.ceil(fit.waterGoal / 250) }, (_, i) => <i key={i} style={{ flex: 1, height: 26, borderRadius: 5, background: i < water / 250 ? '#4FA8FF' : 'rgba(79,168,255,.12)' }} />)}</div>
          <div className="row">{[150, 250, 500].map(ml => <button key={ml} className="btn sm" onClick={() => s.put('water', { id: uid(), date: k, at: Date.now(), ml })}>+{ml}</button>)}{water > 0 && <button className="btn ghost sm" onClick={() => { const last = s.water.filter(w => w.date === k).sort((a, b) => b.at - a.at)[0]; if (last) s.remove('water', last.id) }}>отменить</button>}</div>
        </div>
        <div className="panel">
          <div className="row between"><span className="eyebrow">Активность за неделю</span><b className="mono">{week.length}/{fit.workoutsPerWeek} · {weekMin}/{fit.weeklyMinutes} мин</b></div>
          <Bar v={(weekMin / fit.weeklyMinutes) * 100} style={{ margin: '12px 0' }} />
          <div className="row" style={{ gap: 4 }}>{Array.from({ length: 7 }, (_, i) => { const dk = dayKey(addDays(parseDay(monday), i)); const has = s.workouts.some(w => w.date === dk); return <div key={i} style={{ flex: 1, textAlign: 'center' }}><div style={{ height: 30, borderRadius: 6, background: has ? 'var(--gold)' : 'var(--bg2)', border: dk === k ? '1px solid var(--gold)' : '1px solid var(--line)' }} /><div className="mute2" style={{ fontSize: 10, marginTop: 3 }}>{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i]}</div></div> })}</div>
        </div>
      </div>
      <div className="grid g2">
        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Тренировка</div>
          {todayW.length ? todayW.map(w => <div key={w.id} className="row between" style={{ padding: '6px 0' }}><span><b>{w.type}</b> · {PLACE[w.place].label}</span><span className="mute">{w.minutes} мин · {w.exercises.length} упр.</span></div>) : <div className="mute" style={{ fontSize: 13 }}>Сегодня ещё не тренировался.</div>}
          <div className="row wrap" style={{ marginTop: 12 }}>
            <button className="btn gold" onClick={() => start({})}><Play size={14} />Начать тренировку</button>
            {prog?.days.map(dd => <button key={dd.id} className="btn" onClick={() => start({ programId: prog.id, dayId: dd.id, type: dd.title, place: prog.place, exercises: dd.exercises.map(e => ({ exId: e.exId, name: e.name, sets: Array.from({ length: e.sets }, () => ({})) })) })}><Play size={12} />{dd.title}</button>)}
          </div>
        </div>
        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Последний рекорд</div>
          {lastPR ? <div className="row" style={{ gap: 14 }}><div className="ach-ico" style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}><Trophy size={18} /></div><div><b style={{ fontSize: 16 }}>{lastPR.name}: {lastPR.value} {unitLabel[lastPR.unit]}</b><div className="mute" style={{ fontSize: 13 }}>{fmtDate(lastPR.date)}{lastPR.prev ? ` · было ${lastPR.prev}` : ''}</div>{lastPR.story && <div style={{ fontSize: 13, marginTop: 4, fontStyle: 'italic' }}>«{lastPR.story}»</div>}</div></div> : <div className="mute" style={{ fontSize: 13 }}>Рекорды появляются сами, когда ты бьёшь прошлый результат.</div>}
        </div>
      </div>
      {!d.settings.profile?.heightCm && <div className="panel mute" style={{ fontSize: 13 }}>Заполни рост, дату рождения и цель в <a className="gold" style={{ cursor: 'pointer' }} onClick={() => s.go('profile')}>профиле</a> и вес во вкладке «Тело» — тогда норма калорий посчитается сама, а ИИ сможет подобрать программу под тебя.</div>}
    </div>
  )
}

/* ---------------- Питание ---------------- */
function FoodAdd({ date, onClose }: { date: string; onClose: () => void }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const [online, setOnline] = useState<FoodItem[]>([])
  const [busy, setBusy] = useState(false)
  const [sel, setSel] = useState<FoodItem | null>(null)
  const [amount, setAmount] = useState('100')
  const [meal, setMeal] = useState<Meal['meal']>(() => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack' })
  const [custom, setCustom] = useState<Partial<FoodItem> | null>(null)
  const local = [...s.foods, ...BASE_FOODS].filter(f => !q || (f.name + ' ' + (f.brand || '')).toLowerCase().includes(q.toLowerCase())).slice(0, 40)
  const recent = [...new Map(s.meals.slice().sort((a, b) => b.at - a.at).map(m => [m.name, m])).values()].slice(0, 6)
  const k = (f: FoodItem) => { const a = +amount || 0; const mult = f.per === 'pcs' ? a : a / 100; return { kcal: f.kcal * mult, p: f.p * mult, f: f.f * mult, c: f.c * mult } }
  const add = () => {
    if (!sel) return
    if (sel.source === 'off' && !s.foods.some(x => x.id === sel.id)) s.put('foods', sel)
    const v = k(sel)
    s.put('meals', { id: uid(), date, at: Date.now(), meal, foodId: sel.id, name: sel.name, amount: +amount || 0, per: sel.per, kcal: Math.round(v.kcal), p: +v.p.toFixed(1), f: +v.f.toFixed(1), c: +v.c.toFixed(1) })
    onClose()
  }
  return (
    <Modal title="Что съел или выпил" onClose={onClose} foot={sel ? <button className="btn gold" onClick={add}><Plus size={14} />Добавить</button> : undefined}>
      {!sel && !custom && <>
        <div className="row"><input className="input" autoFocus placeholder="Гречка, банан, кола…" value={q} onChange={e => setQ(e.target.value)} />
          <button className="btn" disabled={!q || busy} onClick={async () => { setBusy(true); try { setOnline(await searchOpenFood(q)) } catch { s.toast({ title: 'Онлайн-поиск недоступен', text: 'Нужен интернет (в программе для ПК/телефона)', kind: 'warn' }) } setBusy(false) }}><Globe size={14} />{busy ? '…' : 'В интернете'}</button></div>
        {!q && recent.length > 0 && <><div className="eyebrow" style={{ margin: '12px 0 6px' }}>Недавнее</div><div className="row wrap" style={{ gap: 6 }}>{recent.map(m => <span key={m.id} className="pick" onClick={() => { const f = [...s.foods, ...BASE_FOODS].find(x => x.id === m.foodId); if (f) { setSel(f); setAmount(String(m.amount)) } else s.put('meals', { ...m, id: uid(), date, at: Date.now() }) }}>{m.name}</span>)}</div></>}
        <div className="col" style={{ gap: 2, marginTop: 10, maxHeight: '44vh', overflowY: 'auto' }}>
          {[...online, ...local].map(f => <div key={f.id} className="nav-item" onClick={() => { setSel(f); setAmount(f.per === 'pcs' ? '1' : '100') }}><div className="grow"><b>{f.name}</b>{f.brand && <span className="mute2"> · {f.brand}</span>}<div className="mute2" style={{ fontSize: 11.5 }}>{f.kcal} ккал · Б{f.p} Ж{f.f} У{f.c} на {f.per === 'pcs' ? '1 шт' : f.per === 'ml' ? '100 мл' : '100 г'}</div></div>{f.source === 'off' && <span className="tag">онлайн</span>}</div>)}
        </div>
        <button className="btn ghost sm" style={{ marginTop: 10 }} onClick={() => setCustom({ name: q, per: 'g' })}><Plus size={12} />Свой продукт</button>
      </>}
      {custom && (
        <div className="col" style={{ gap: 10 }}>
          <input className="input" placeholder="Название" value={custom.name || ''} onChange={e => setCustom({ ...custom, name: e.target.value })} />
          <div className="grid g4">{([['kcal', 'Ккал'], ['p', 'Белки'], ['f', 'Жиры'], ['c', 'Углеводы']] as const).map(([f, l]) => <label key={f} className="field"><span>{l}</span><input type="number" className="input" value={(custom as any)[f] ?? ''} onChange={e => setCustom({ ...custom, [f]: +e.target.value })} /></label>)}</div>
          <Seg value={custom.per as any} onChange={v => setCustom({ ...custom, per: v as any })} options={[['g', 'на 100 г'], ['ml', 'на 100 мл'], ['pcs', 'на 1 шт']]} />
          <button className="btn gold" onClick={() => { if (!custom.name) return; const f: FoodItem = { id: uid(), name: custom.name, kcal: custom.kcal || 0, p: custom.p || 0, f: custom.f || 0, c: custom.c || 0, per: custom.per || 'g', source: 'custom' }; s.put('foods', f); setSel(f); setCustom(null) }}>Сохранить продукт</button>
        </div>
      )}
      {sel && (
        <div className="col" style={{ gap: 12 }}>
          <div className="row between"><b style={{ fontSize: 16 }}>{sel.name}</b><button className="btn ghost sm" onClick={() => setSel(null)}>Другой</button></div>
          <div className="row"><input type="number" className="input" autoFocus style={{ width: 140, fontSize: 18 }} value={amount} onChange={e => setAmount(e.target.value)} /><span>{sel.per === 'pcs' ? 'шт' : sel.per === 'ml' ? 'мл' : 'г'}</span>
            {(sel.per === 'pcs' ? [1, 2, 3] : [50, 100, 150, 200, 300]).map(a => <button key={a} className="btn sm" onClick={() => setAmount(String(a))}>{a}</button>)}</div>
          <Seg value={meal} onChange={setMeal} options={Object.entries(MEAL) as any} />
          {(() => { const v = k(sel); return <div className="grid g4">{[['Ккал', v.kcal], ['Белки', v.p], ['Жиры', v.f], ['Углеводы', v.c]].map(([l, x]) => <div key={l as string} className="panel" style={{ padding: 10, textAlign: 'center' }}><div className="eyebrow">{l}</div><b style={{ font: '700 20px var(--head)' }}>{Math.round(x as number)}</b></div>)}</div> })()}
        </div>
      )}
    </Modal>
  )
}

function Food() {
  const s = useStore()
  const fit = useFit()
  const [date, setDate] = useState(dayKey())
  const [add, setAdd] = useState(false)
  const [goals, setGoals] = useState(false)
  const meals = s.meals.filter(m => m.date === date)
  const tot = (f: 'kcal' | 'p' | 'f' | 'c') => Math.round(meals.reduce((a, m) => a + m[f], 0))
  const water = s.water.filter(w => w.date === date).reduce((a, w) => a + w.ml, 0)
  const days = Array.from({ length: 7 }, (_, i) => dayKey(addDays(parseDay(date), i - 6)))
  const maxK = Math.max(1, fit.kcalGoal || 0, ...days.map(dk => s.meals.filter(m => m.date === dk).reduce((a, m) => a + m.kcal, 0)))
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
      <div className="col" style={{ gap: 14 }}>
        <div className="row between">
          <div className="row"><button className="btn icon" onClick={() => setDate(dayKey(addDays(parseDay(date), -1)))}><ChevronLeft size={15} /></button><b style={{ minWidth: 120, textAlign: 'center' }}>{date === dayKey() ? 'Сегодня' : fmtDate(date)}</b><button className="btn icon" onClick={() => setDate(dayKey(addDays(parseDay(date), 1)))}><ChevronRight size={15} /></button></div>
          <button className="btn gold" onClick={() => setAdd(true)}><Plus size={15} />Еда или напиток</button>
        </div>
        <div className="panel"><div className="grid g4">{([['Ккал', 'kcal', fit.kcalGoal, '#FF9F43'], ['Белки', 'p', fit.proteinGoal, '#5FD3A3'], ['Жиры', 'f', fit.fatGoal, '#FFD166'], ['Углеводы', 'c', fit.carbGoal, '#4FA8FF']] as const).filter((_, i) => i === 0 || fit.trackMacros).map(([l, f, g, c]) => <div key={f}><div className="eyebrow">{l}</div><div style={{ font: '700 24px var(--head)', color: c }}>{tot(f)}<small className="mute" style={{ fontSize: 13 }}>{g ? ` / ${g}` : ''}</small></div><Bar v={g ? (tot(f) / g) * 100 : 0} thin color={c} /></div>)}</div></div>
        {(Object.keys(MEAL) as Meal['meal'][]).map(mk => { const list = meals.filter(m => m.meal === mk); return (
          <div key={mk} className="panel" style={{ padding: 14 }}>
            <div className="row between"><b>{MEAL[mk]}</b><span className="mute mono" style={{ fontSize: 12 }}>{Math.round(list.reduce((a, m) => a + m.kcal, 0))} ккал</span></div>
            {list.map(m => <div key={m.id} className="row" style={{ gap: 10, padding: '6px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}><span className="grow">{m.name} <span className="mute2">{m.amount} {m.per === 'pcs' ? 'шт' : m.per === 'ml' ? 'мл' : 'г'}</span></span><span className="mono">{m.kcal}</span>{fit.trackMacros && <span className="mono mute2" style={{ fontSize: 11 }}>Б{m.p} Ж{m.f} У{m.c}</span>}<button className="btn ghost icon sm" onClick={() => s.remove('meals', m.id)}><X size={11} /></button></div>)}
            {!list.length && <div className="mute2" style={{ fontSize: 12.5, marginTop: 4 }}>—</div>}
          </div>
        ) })}
      </div>
      <div className="col" style={{ gap: 14 }}>
        <div className="panel"><div className="row between"><span className="eyebrow row" style={{ gap: 6 }}><Droplets size={13} color="#4FA8FF" />Вода</span><b className="mono">{water} / {fit.waterGoal} мл</b></div><Bar v={(water / fit.waterGoal) * 100} color="#4FA8FF" style={{ margin: '10px 0' }} /><div className="row">{[150, 250, 500].map(ml => <button key={ml} className="btn sm" onClick={() => s.put('water', { id: uid(), date, at: Date.now(), ml })}>+{ml} мл</button>)}</div></div>
        <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 10 }}>7 дней</div><div className="bars" style={{ height: 110 }}>{days.map(dk => { const v = s.meals.filter(m => m.date === dk).reduce((a, m) => a + m.kcal, 0); return <div key={dk} className="b" title={`${dk}: ${Math.round(v)} ккал`}><i style={{ height: `${(v / maxK) * 100}%`, background: 'linear-gradient(180deg,#FFB347,#B85C1E)' }} /><span className="mute2" style={{ fontSize: 10 }}>{dk.slice(8)}</span></div> })}</div></div>
        <div className="panel"><div className="row between"><div className="h2" style={{ fontSize: 13 }}>Цели</div><button className="btn ghost sm" onClick={() => setGoals(!goals)}>{goals ? 'Готово' : 'Изменить'}</button></div>
          {goals ? <div className="grid g2" style={{ marginTop: 10 }}>{([['kcalGoal', 'Ккал'], ['proteinGoal', 'Белки, г'], ['fatGoal', 'Жиры, г'], ['carbGoal', 'Углеводы, г'], ['waterGoal', 'Вода, мл']] as const).map(([f, l]) => <label key={f} className="field"><span>{l}</span><input type="number" className="input" value={(fit as any)[f] ?? ''} onChange={e => s.setSettings({ fitness: { ...fit, [f]: +e.target.value || undefined } })} /></label>)}
            <label className="row" style={{ gap: 8, gridColumn: '1/-1', fontSize: 13 }}><input type="checkbox" checked={fit.trackMacros} onChange={e => s.setSettings({ fitness: { ...fit, trackMacros: e.target.checked } })} style={{ accentColor: 'var(--gold)' }} />Считать БЖУ (можно только калории)</label></div>
            : <div className="mute" style={{ fontSize: 13, marginTop: 8 }}>{fit.kcalGoal || '?'} ккал{fit.trackMacros ? ` · Б ${fit.proteinGoal || '?'} · Ж ${fit.fatGoal || '?'} · У ${fit.carbGoal || '?'}` : ''} · вода {fit.waterGoal} мл. Попроси ИИ рассчитать под твою цель.</div>}
        </div>
      </div>
      {add && <FoodAdd date={date} onClose={() => setAdd(false)} />}
    </div>
  )
}

/* ---------------- Программы ---------------- */
function ProgramEditor({ init, onClose }: { init?: Program; onClose: () => void }) {
  const s = useStore()
  const [p, setP] = useState<Program>(init || { id: uid(), name: '', goal: '', place: s.settings.fitness?.defaultPlace || 'gym', daysPerWeek: 3, days: [{ id: uid(), title: 'День A', exercises: [] }], active: false, note: '', createdAt: Date.now() })
  const [pickFor, setPickFor] = useState<string | null>(null)
  const save = () => { if (!p.name) return; if (s.programs.some(x => x.id === p.id)) s.patch('programs', p.id, p); else s.put('programs', p); onClose() }
  return (
    <Modal wide title={init ? 'Программа' : 'Новая программа'} onClose={onClose} foot={<button className="btn gold" onClick={save}>Сохранить</button>}>
      <div className="col" style={{ gap: 12 }}>
        <div className="grid g3"><input className="input" style={{ fontWeight: 700 }} placeholder="Название" value={p.name} onChange={e => setP({ ...p, name: e.target.value })} /><input className="input" placeholder="Цель: сила, рельеф…" value={p.goal} onChange={e => setP({ ...p, goal: e.target.value })} /><input type="number" className="input" placeholder="раз в неделю" value={p.daysPerWeek} onChange={e => setP({ ...p, daysPerWeek: +e.target.value })} /></div>
        <PlacePick value={p.place} onChange={x => setP({ ...p, place: x })} />
        {p.days.map(dd => (
          <div key={dd.id} className="panel" style={{ padding: 12 }}>
            <div className="row between"><input className="h3" style={{ background: 'none', border: 0, outline: 'none' }} value={dd.title} onChange={e => setP({ ...p, days: p.days.map(x => x.id === dd.id ? { ...x, title: e.target.value } : x) })} /><button className="btn ghost icon sm" onClick={() => setP({ ...p, days: p.days.filter(x => x.id !== dd.id) })}><X size={13} /></button></div>
            {dd.exercises.map((e, i) => <div key={i} className="row" style={{ gap: 8, marginTop: 6 }}><span className="grow">{e.name}</span>
              <input type="number" className="input" style={{ width: 70 }} value={e.sets} onChange={x => setP({ ...p, days: p.days.map(y => y.id !== dd.id ? y : { ...y, exercises: y.exercises.map((z, k) => k === i ? { ...z, sets: +x.target.value } : z) }) })} /><span className="mute2">×</span>
              <input className="input" style={{ width: 90 }} value={e.reps} onChange={x => setP({ ...p, days: p.days.map(y => y.id !== dd.id ? y : { ...y, exercises: y.exercises.map((z, k) => k === i ? { ...z, reps: x.target.value } : z) }) })} />
              <button className="btn ghost icon sm" onClick={() => setP({ ...p, days: p.days.map(y => y.id !== dd.id ? y : { ...y, exercises: y.exercises.filter((_, k) => k !== i) }) })}><X size={11} /></button></div>)}
            <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setPickFor(dd.id)}><Plus size={12} />упражнение</button>
          </div>
        ))}
        <button className="btn" onClick={() => setP({ ...p, days: [...p.days, { id: uid(), title: `День ${String.fromCharCode(65 + p.days.length)}`, exercises: [] }] })}><Plus size={14} />День</button>
        <textarea className="textarea" rows={2} placeholder="Заметки: прогрессия, отдых между подходами…" value={p.note} onChange={e => setP({ ...p, note: e.target.value })} />
      </div>
      {pickFor && <ExercisePicker place={p.place} onClose={() => setPickFor(null)} onPick={e => { setP({ ...p, days: p.days.map(y => y.id !== pickFor ? y : { ...y, exercises: [...y.exercises, { exId: e.id, name: e.name, sets: 3, reps: e.unit === 'time' ? '30-60с' : '8-12' }] }) }); setPickFor(null) }} />}
    </Modal>
  )
}

function Programs({ start }: { start: (w: Partial<Workout>) => void }) {
  const s = useStore()
  const [edit, setEdit] = useState<Program | 'new' | null>(null)
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="row"><button className="btn gold" onClick={() => setEdit('new')}><Plus size={14} />Своя программа</button><button className="btn" onClick={() => s.go('body', { tab: 'ai' })}><Bot size={14} />Попросить ИИ составить</button></div>
      {s.programs.map(p => (
        <div key={p.id} className="panel" style={p.active ? { borderColor: 'var(--gold)' } : undefined}>
          <div className="row between wrap"><div><div className="row" style={{ gap: 8 }}><b style={{ fontSize: 16 }}>{p.name}</b>{p.byAi && <span className="tag"><Bot size={10} />ИИ</span>}{p.active && <span className="tag gold" style={{ color: 'var(--gold)' }}>активна</span>}</div><div className="mute" style={{ fontSize: 12.5 }}>{p.goal} · {PLACE[p.place].label} · {p.daysPerWeek} р/нед</div></div>
            <div className="row"><button className="btn sm" onClick={() => s.mut(d => { d.programs = d.programs.map(x => ({ ...x, active: x.id === p.id ? !p.active : false })) })}>{p.active ? 'Снять' : 'Сделать активной'}</button><button className="btn sm" onClick={() => setEdit(p)}>Изменить</button><button className="btn ghost icon sm" onClick={() => confirm('Удалить программу?') && s.remove('programs', p.id)}><Trash2 size={13} /></button></div></div>
          <div className="grid g3" style={{ marginTop: 12 }}>
            {p.days.map(dd => <div key={dd.id} style={{ padding: 12, borderRadius: 10, background: 'var(--bg2)', border: '1px solid var(--line)' }}>
              <div className="row between"><b>{dd.title}</b><button className="btn gold sm" onClick={() => start({ programId: p.id, dayId: dd.id, type: dd.title, place: p.place, exercises: dd.exercises.map(e => ({ exId: e.exId, name: e.name, sets: Array.from({ length: e.sets }, () => ({})) })) })}><Play size={11} /></button></div>
              {dd.exercises.map((e, i) => <div key={i} className="mute" style={{ fontSize: 12.5, marginTop: 4 }}>{e.name} · <span className="mono">{e.sets}×{e.reps}</span>{e.rest ? ` · ${e.rest}` : ''}</div>)}
            </div>)}
          </div>
          {p.note && <div className="mute2" style={{ fontSize: 12.5, marginTop: 10 }}>{p.note}</div>}
        </div>
      ))}
      {!s.programs.length && <Empty icon="Dumbbell" title="Программ пока нет" text="Собери свою или попроси ИИ: он учтёт место, инвентарь, рекорды, замеры и цель из профиля." />}
      {edit && <ProgramEditor init={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

/* ---------------- Упражнения и инвентарь ---------------- */
function Exercises() {
  const s = useStore()
  const fit = useFit()
  const [q, setQ] = useState(''), [mus, setMus] = useState(''), [place, setPlace] = useState<'' | Place>('')
  const [add, setAdd] = useState<Partial<Exercise> | null>(null)
  const list = allExercises(s.exercises).filter(e => (!q || (e.name + (e.en || '')).toLowerCase().includes(q.toLowerCase())) && (!mus || e.muscles.includes(mus)) && (!place || e.places.includes(place)))
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', alignItems: 'start' }}>
      <div className="panel">
        <div className="row"><div className="search" style={{ cursor: 'auto', flex: 1 }}><Search size={14} /><input style={{ background: 'none', border: 0, outline: 'none', width: '100%' }} placeholder="Поиск упражнений" value={q} onChange={e => setQ(e.target.value)} /></div><button className="btn" onClick={() => setAdd({ muscles: [], equipment: ['none'], places: ['home', 'gym'], kind: 'strength', unit: 'reps' })}><Plus size={14} />Своё</button></div>
        <div className="row wrap" style={{ gap: 5, margin: '10px 0' }}><span className={`pick${!place ? ' on' : ''}`} onClick={() => setPlace('')}>Везде</span>{(Object.keys(PLACE) as Place[]).map(p => <span key={p} className={`pick${place === p ? ' on' : ''}`} onClick={() => setPlace(p)}>{PLACE[p].label}</span>)}<span style={{ width: 10 }} />{MUSCLES.map(m => <span key={m} className={`pick${mus === m ? ' on' : ''}`} onClick={() => setMus(mus === m ? '' : m)}>{m}</span>)}</div>
        <div className="col" style={{ gap: 2 }}>{list.map(e => { const ok = e.equipment.every(x => fit.inventory.includes(x)); return (
          <div key={e.id} className="row" style={{ gap: 10, padding: '8px 6px', borderBottom: '1px solid var(--line)' }}>
            <div className="grow"><b>{e.name}</b>{e.custom && <span className="tag" style={{ marginLeft: 6 }}>своё</span>}<div className="mute2" style={{ fontSize: 11.5 }}>{e.muscles.join(', ')} · {e.equipment.map(x => EQUIPMENT.find(q => q.id === x)?.name).join(', ')}{e.tips ? ` · ${e.tips}` : ''}</div></div>
            <span className="tag" style={{ color: ok ? 'var(--ok)' : 'var(--mute2)' }}>{ok ? 'есть дома' : 'зал'}</span>
            {e.custom && <button className="btn ghost icon sm" onClick={() => s.remove('exercises', e.id)}><X size={11} /></button>}
          </div>
        ) })}</div>
      </div>
      <div className="panel">
        <div className="h2" style={{ fontSize: 13, marginBottom: 6 }}>Мой инвентарь</div>
        <div className="mute2" style={{ fontSize: 12, marginBottom: 12 }}>Отметь, что есть дома. Домашние тренировки и программы ИИ будут учитывать только это.</div>
        <div className="row wrap" style={{ gap: 6 }}>{EQUIPMENT.map(e => <span key={e.id} className={`pick${fit.inventory.includes(e.id) ? ' on' : ''}`} onClick={() => s.setSettings({ fitness: { ...fit, inventory: fit.inventory.includes(e.id) ? fit.inventory.filter(x => x !== e.id) : [...fit.inventory, e.id] } })}>{e.name}</span>)}</div>
        <div className="sep" />
        <div className="field"><span>Где тренируюсь обычно</span><PlacePick value={fit.defaultPlace} onChange={p => s.setSettings({ fitness: { ...fit, defaultPlace: p } })} /></div>
        <div className="grid g2" style={{ marginTop: 12 }}>
          <label className="field"><span>Тренировок в неделю</span><input type="number" className="input" value={fit.workoutsPerWeek} onChange={e => s.setSettings({ fitness: { ...fit, workoutsPerWeek: +e.target.value || 3 } })} /></label>
          <label className="field"><span>Минут в неделю</span><input type="number" className="input" value={fit.weeklyMinutes} onChange={e => s.setSettings({ fitness: { ...fit, weeklyMinutes: +e.target.value || 150 } })} /></label>
        </div>
      </div>
      {add && (
        <Modal title="Своё упражнение" onClose={() => setAdd(null)} foot={<button className="btn gold" onClick={() => { if (!add.name) return; s.put('exercises', { ...add, id: 'c-' + uid(), custom: true } as Exercise); setAdd(null) }}>Сохранить</button>}>
          <div className="col" style={{ gap: 10 }}>
            <input className="input" autoFocus placeholder="Название" value={add.name || ''} onChange={e => setAdd({ ...add, name: e.target.value })} />
            <div className="field"><span>Мышцы</span><div className="row wrap" style={{ gap: 5 }}>{MUSCLES.map(m => <span key={m} className={`pick${add.muscles!.includes(m) ? ' on' : ''}`} onClick={() => setAdd({ ...add, muscles: add.muscles!.includes(m) ? add.muscles!.filter(x => x !== m) : [...add.muscles!, m] })}>{m}</span>)}</div></div>
            <div className="field"><span>Инвентарь</span><div className="row wrap" style={{ gap: 5 }}>{EQUIPMENT.map(m => <span key={m.id} className={`pick${add.equipment!.includes(m.id) ? ' on' : ''}`} onClick={() => setAdd({ ...add, equipment: add.equipment!.includes(m.id) ? add.equipment!.filter(x => x !== m.id) : [...add.equipment!, m.id] })}>{m.name}</span>)}</div></div>
            <div className="field"><span>Где</span><div className="row" style={{ gap: 5 }}>{(Object.keys(PLACE) as Place[]).map(p => <span key={p} className={`pick${add.places!.includes(p) ? ' on' : ''}`} onClick={() => setAdd({ ...add, places: add.places!.includes(p) ? add.places!.filter(x => x !== p) : [...add.places!, p] })}>{PLACE[p].label}</span>)}</div></div>
            <Seg value={add.unit as any} onChange={v => setAdd({ ...add, unit: v as any })} options={[['reps', 'Повторы / вес'], ['time', 'Время'], ['distance', 'Дистанция']]} />
          </div>
        </Modal>
      )}
    </div>
  )
}

/* ---------------- Тело ---------------- */
function Body() {
  const s = useStore()
  const [f, setF] = useState<Record<string, string>>({})
  const [cmp, setCmp] = useState<string[]>([])
  const logs = s.body.slice().sort((a, b) => a.date.localeCompare(b.date))
  const wl = logs.filter(b => b.weight)
  const photos = logs.flatMap(b => b.photoIds.map(id => ({ id, date: b.date })))
  const mn = Math.min(...wl.map(b => b.weight!)) - 1, mx = Math.max(...wl.map(b => b.weight!)) + 1
  const save = (photoIds: string[] = []) => {
    const num = (k: string) => (f[k] ? +f[k] : undefined)
    const ex = s.body.find(b => b.date === dayKey())
    const entry = { weight: num('weight'), fat: num('fat'), waist: num('waist'), chest: num('chest'), arm: num('arm'), hips: num('hips') }
    const clean = Object.fromEntries(Object.entries(entry).filter(([, v]) => v != null))
    if (ex) s.patch('body', ex.id, { ...clean, photoIds: [...ex.photoIds, ...photoIds], note: f.note ?? ex.note })
    else s.put('body', { id: uid(), date: dayKey(), ...clean, photoIds, note: f.note || '' })
    setF({})
  }
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.3fr)', alignItems: 'start' }}>
      <div className="panel col" style={{ gap: 10 }}>
        <div className="h2" style={{ fontSize: 13 }}>Замер сегодня</div>
        <div className="grid g3">{[['weight', 'Вес, кг'], ['fat', 'Жир, %'], ['waist', 'Талия'], ['chest', 'Грудь'], ['arm', 'Рука'], ['hips', 'Бёдра']].map(([k, l]) => <label key={k} className="field"><span>{l}</span><input type="number" step="0.1" className="input" value={f[k] || ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>)}</div>
        <input className="input" placeholder="Заметка" value={f.note || ''} onChange={e => setF({ ...f, note: e.target.value })} />
        <div className="row"><button className="btn gold" onClick={() => save()}><Check size={14} />Сохранить</button>
          <label className="btn"><Camera size={14} />Фото формы<input type="file" accept="image/*" multiple hidden onChange={async e => { const ids = await uploadFiles(e.target.files!, { tags: ['форма'], caption: 'Форма тела' }); for (const id of ids) s.patch('media', id, { hidden: true }); save(ids) }} /></label></div>
        <div className="mute2" style={{ fontSize: 12 }}>Фото формы не попадают в общую галерею и не показываются на главной.</div>
        <div className="sep" />
        {logs.slice().reverse().slice(0, 10).map(b => <div key={b.id} className="row" style={{ gap: 10, fontSize: 13, padding: '5px 0', borderBottom: '1px solid var(--line)' }}><span className="mute2" style={{ width: 70 }}>{fmtDate(b.date)}</span><span className="grow">{[b.weight && `${b.weight} кг`, b.fat && `${b.fat}%`, b.waist && `талия ${b.waist}`, b.arm && `рука ${b.arm}`].filter(Boolean).join(' · ')}{b.photoIds.length ? ` · 📷${b.photoIds.length}` : ''}</span><button className="btn ghost icon sm" onClick={() => s.remove('body', b.id)}><X size={11} /></button></div>)}
      </div>
      <div className="col" style={{ gap: 16 }}>
        <div className="panel">
          <div className="row between"><div className="h2" style={{ fontSize: 13 }}>Вес</div>{wl.length > 1 && <b className="mono" style={{ color: wl[wl.length - 1].weight! <= wl[0].weight! ? 'var(--ok)' : 'var(--warn)' }}>{(wl[wl.length - 1].weight! - wl[0].weight!).toFixed(1)} кг</b>}</div>
          {wl.length > 1 ? <svg viewBox={`0 0 ${(wl.length - 1) * 30} 100`} preserveAspectRatio="none" style={{ width: '100%', height: 140, marginTop: 10 }}><path d={wl.map((b, i) => `${i ? 'L' : 'M'}${i * 30},${100 - ((b.weight! - mn) / (mx - mn)) * 100}`).join(' ')} fill="none" stroke="var(--gold)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg> : <div className="mute2" style={{ fontSize: 13, marginTop: 8 }}>Нужно хотя бы два взвешивания.</div>}
        </div>
        <div className="panel">
          <div className="row between"><div className="h2" style={{ fontSize: 13 }}>Фото формы</div><span className="mute2" style={{ fontSize: 12 }}>выбери два — сравню</span></div>
          {cmp.length === 2 && <div className="grid g2" style={{ margin: '12px 0' }}>{cmp.map(id => <div key={id} style={{ borderRadius: 10, overflow: 'hidden' }}><Thumb id={id} full style={{ width: '100%', display: 'block' }} /><div className="mute2" style={{ fontSize: 11.5, marginTop: 4 }}>{fmtDate(photos.find(p => p.id === id)!.date)}</div></div>)}</div>}
          <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>{photos.map(p => <div key={p.id} onClick={() => setCmp(c => c.includes(p.id) ? c.filter(x => x !== p.id) : [...c.slice(-1), p.id])} style={{ width: 92, height: 120, borderRadius: 8, overflow: 'hidden', cursor: 'pointer', outline: cmp.includes(p.id) ? '2px solid var(--gold)' : 'none' }}><Thumb id={p.id} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>)}</div>
          {!photos.length && <div className="mute2" style={{ fontSize: 13, marginTop: 8 }}>Фотографируйся раз в 2–4 недели при одном свете — прогресс станет видно.</div>}
        </div>
      </div>
    </div>
  )
}

/* ---------------- Рекорды ---------------- */
function Records() {
  const s = useStore()
  const [add, setAdd] = useState<Partial<PR> | null>(null)
  const best = useMemo(() => { const m = new Map<string, PR>(); for (const p of s.prs) { const k = p.name + p.unit; const c = m.get(k); if (!c || p.value > c.value) m.set(k, p) } return [...m.values()] }, [s.prs])
  const all = s.prs.slice().sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.3fr)', alignItems: 'start' }}>
      <div className="panel">
        <div className="row between" style={{ marginBottom: 12 }}><div className="h2" style={{ fontSize: 13 }}>Лучшие результаты</div><button className="btn sm" onClick={() => setAdd({ date: dayKey(), unit: 'kg' })}><Plus size={12} />Вручную</button></div>
        {best.map(p => <div key={p.id} className="row" style={{ gap: 10, padding: '8px 0', borderBottom: '1px solid var(--line)' }}><Trophy size={15} className="gold" /><span className="grow">{p.name}</span><b style={{ font: '700 18px var(--head)' }}>{p.value}</b><span className="mute2" style={{ fontSize: 12 }}>{unitLabel[p.unit]}</span></div>)}
        {!best.length && <div className="mute2" style={{ fontSize: 13 }}>Пока пусто. Рекорд засчитывается сам, когда в тренировке ты превзошёл прошлый результат.</div>}
      </div>
      <div className="col" style={{ gap: 12 }}>
        {all.map(p => (
          <div key={p.id} className="panel" style={{ borderColor: 'rgba(212,175,55,.35)', background: 'linear-gradient(90deg, var(--gold-dim), transparent 60%), var(--panel)' }}>
            <div className="row between"><div><div className="eyebrow">{fmtDate(p.date)}</div><b style={{ fontSize: 16 }}>{p.name}: {p.value} {unitLabel[p.unit]}</b>{p.prev != null && <span className="tag" style={{ marginLeft: 8, color: 'var(--ok)' }}>+{(p.value - p.prev).toFixed(p.unit === 'km' ? 1 : 0)} {unitLabel[p.unit]}</span>}</div><button className="btn ghost icon sm" onClick={() => s.remove('prs', p.id)}><X size={12} /></button></div>
            <textarea className="textarea" rows={2} style={{ marginTop: 10 }} placeholder="Как это было? Что почувствовал, когда перешёл через себя…" defaultValue={p.story} onBlur={e => s.patch('prs', p.id, { story: e.target.value })} />
          </div>
        ))}
      </div>
      {add && <Modal title="Записать рекорд" onClose={() => setAdd(null)} foot={<button className="btn gold" onClick={() => { if (!add.name || !add.value) return; s.put('prs', { id: uid(), exId: 'custom', story: '', ...add } as PR); setAdd(null) }}>Сохранить</button>}>
        <div className="col" style={{ gap: 10 }}>
          <input className="input" list="exlist" placeholder="Упражнение" value={add.name || ''} onChange={e => setAdd({ ...add, name: e.target.value })} /><datalist id="exlist">{allExercises(s.exercises).map(e => <option key={e.id} value={e.name} />)}</datalist>
          <div className="row"><input type="number" className="input" placeholder="результат" value={add.value ?? ''} onChange={e => setAdd({ ...add, value: +e.target.value })} /><Seg value={add.unit as any} onChange={v => setAdd({ ...add, unit: v as any })} options={[['kg', 'кг'], ['reps', 'повторы'], ['sec', 'сек'], ['km', 'км']]} /></div>
          <input type="date" className="input" value={add.date} onChange={e => setAdd({ ...add, date: e.target.value })} />
          <textarea className="textarea" rows={3} placeholder="История рекорда" value={add.story || ''} onChange={e => setAdd({ ...add, story: e.target.value })} />
        </div></Modal>}
    </div>
  )
}

/* ---------------- История тренировок ---------------- */
function History({ start }: { start: (w: Partial<Workout>) => void }) {
  const s = useStore()
  const list = s.workouts.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  const total = list.reduce((a, w) => a + w.minutes, 0)
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row between"><span className="mute">Всего: <b className="gold">{list.length}</b> тренировок · <b className="gold">{Math.round(total / 6) / 10}</b> ч</span><button className="btn gold" onClick={() => start({})}><Play size={14} />Начать тренировку</button></div>
      {list.map(w => { const P = PLACE[w.place]; return (
        <div key={w.id} className="panel">
          <div className="row between"><div className="row" style={{ gap: 10 }}><P.icon size={18} className="gold" /><div><b>{w.type}</b><div className="mute2" style={{ fontSize: 12 }}>{fmtDate(w.date)} · {P.label} · {w.minutes} мин{w.feel ? ` · ${['😵', '😕', '😐', '🙂', '🔥'][w.feel - 1]}` : ''}</div></div></div>
            <div className="row"><button className="btn sm" onClick={() => start({ ...w, start: Date.now() })}>Изменить</button><button className="btn sm" onClick={() => start({ type: w.type, place: w.place, exercises: w.exercises.map(e => ({ ...e, sets: e.sets.map(z => ({ ...z, done: false })) })) })}>Повторить</button><button className="btn ghost icon sm" onClick={() => confirm('Удалить тренировку?') && s.remove('workouts', w.id)}><Trash2 size={13} /></button></div></div>
          <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>{w.exercises.map((e, i) => <span key={i} className="tag" style={{ fontSize: 12 }}>{e.name}: {e.sets.map(z => z.weight ? `${z.weight}×${z.reps}` : z.reps || (z.sec ? `${z.sec}с` : z.km ? `${z.km}км` : '·')).join(', ')}</span>)}</div>
          {w.note && <div className="mute" style={{ fontSize: 13, marginTop: 8 }}>{w.note}</div>}
        </div>
      ) })}
      {!list.length && <Empty icon="Dumbbell" title="Тренировок пока нет" text="Начни первую — хаб сам посчитает время и отметит рекорды." />}
    </div>
  )
}

export default function Fitness() {
  const s = useStore()
  const tab = s.params.tab || 'today'
  const [live, setLive] = useState<Partial<Workout> | null>(null)
  const T: Record<string, string> = { today: 'Сегодня', workouts: 'Тренировки', programs: 'Программы', exercises: 'Упражнения и инвентарь', food: 'Питание', body: 'Тело и форма', records: 'Рекорды', ai: 'Тренер' }
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow row" style={{ gap: 6 }}><Flame size={12} />Физическая активность</div><div className="h1" style={{ marginTop: 6 }}>{T[tab]}</div></div>
        <Seg value={tab} onChange={v => s.go('body', { tab: v })} options={[['today', 'Сегодня'], ['workouts', 'Тренировки'], ['programs', 'Программы'], ['food', 'Питание'], ['body', 'Тело'], ['records', 'Рекорды'], ['exercises', 'Упражнения'], ['ai', 'Тренер ИИ']]} />
      </div>
      {tab === 'today' && <Today start={setLive} />}
      {tab === 'workouts' && <History start={setLive} />}
      {tab === 'programs' && <Programs start={setLive} />}
      {tab === 'exercises' && <Exercises />}
      {tab === 'food' && <Food />}
      {tab === 'body' && <Body />}
      {tab === 'records' && <Records />}
      {tab === 'ai' && <AiChat section="body" />}
      {live && <WorkoutLogger init={live} onClose={() => setLive(null)} />}
    </>
  )
}
