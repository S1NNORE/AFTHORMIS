import { useEffect, useRef } from 'react'
import { Search, Zap, Bot, Pause, Play, Square, Coffee, Briefcase, Feather } from 'lucide-react'
import { useStore, pickData } from './store'
import { NAV, FUN_NAV } from './nav'
import Fun, { TitlePage } from './pages/Fun'
import Recap from './pages/Recap'
import { applyTheme } from './theme'
import { UpdateBanner, WhatsNew, runCheck } from './components/Updates'
import { Briefcase as BriefIcon, Popcorn } from 'lucide-react'
import { Icon } from './components/icons'
import { QuickNote } from './components/QuickNote'
import { Palette } from './components/Palette'
import { Modal, Bar } from './components/ui'
import { fmtClock, fmtHours, dayKey } from './util'
import { ACHIEVEMENTS, devLevel, hotTasks, todayMs } from './derived'
import { initTauri, systemIdleMs, notify, isTauri } from './bridge'

import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import ProjectPage from './pages/ProjectPage'
import EntityPage from './pages/EntityPage'
import Board from './pages/Board'
import TaskPage from './pages/TaskPage'
import Journal from './pages/Journal'
import Gallery from './pages/Gallery'
import Focus from './pages/Focus'
import Stats from './pages/Stats'
import Skills from './pages/Skills'
import Plans from './pages/Plans'
import Trophies from './pages/Trophies'
import InboxPage from './pages/Inbox'
import Claude from './pages/Claude'
import SettingsPage from './pages/Settings'
import Schedule from './pages/Schedule'
import { LockScreen, Onboarding } from './components/Gate'
import { occurrencesOn, occStart } from './schedule'
import { startAutoSync } from './sync'

const PAGES: Record<string, () => JSX.Element> = {
  dashboard: Dashboard, projects: Projects, project: ProjectPage, entity: EntityPage, board: Board, task: TaskPage,
  journal: Journal, gallery: Gallery, focus: Focus, stats: Stats, skills: Skills, plans: Plans, trophies: Trophies,
  inbox: InboxPage, claude: Claude, settings: SettingsPage, schedule: Schedule, fun: Fun, title: TitlePage, recap: Recap,
}

const IDLE_GRACE = 2 * 60_000 // до 2 минут без мыши — это «думаю», не простой

function useFocusEngine() {
  useEffect(() => {
    let lastPing = 0
    const ping = () => {
      const now = Date.now()
      if (now - lastPing < 3000) return
      lastPing = now
      const f = useStore.getState().focus
      if (f.running) useStore.getState().setFocus({ lastActivity: now })
    }
    const evs = ['mousemove', 'keydown', 'pointerdown', 'wheel', 'touchstart']
    evs.forEach(e => window.addEventListener(e, ping, { passive: true }))

    const tick = async () => {
      const st = useStore.getState()
      const f = st.focus
      if (!f.running) return
      const now = Date.now()
      let dt = now - (f.lastTick || now)
      const p: Partial<typeof f> = { lastTick: now }
      if (dt > 90_000) { p.breakMs = f.breakMs + dt; st.setFocus(p); return } // приложение спало
      if (f.paused) { p.breakMs = f.breakMs + dt; st.setFocus(p); return }
      const sys = await systemIdleMs()
      const idle = sys ?? now - (f.lastActivity || now)
      if (sys != null && sys < 3000) p.lastActivity = now
      if (idle < IDLE_GRACE) {
        p.activeMs = f.activeMs + dt + (f.afkPrompted ? 0 : f.idleMs)
        if (!f.afkPrompted) p.idleMs = 0
      } else {
        p.idleMs = f.idleMs + dt
      }
      const afkMs = st.settings.afkMinutes * 60_000
      if (idle >= afkMs && !f.afkPrompted) {
        p.afkPrompted = true
        st.setUI({ afkOpen: true })
        notify('AFTHORMIS', `Ты неактивен уже ${st.settings.afkMinutes} мин. Продолжить работу или оставить паузу?`)
      }
      st.setFocus(p)
    }
    const iv = setInterval(tick, 1000)
    return () => { clearInterval(iv); evs.forEach(e => window.removeEventListener(e, ping)) }
  }, [])
}

function useAchievements() {
  const tasks = useStore(s => s.tasks), sessions = useStore(s => s.sessions), media = useStore(s => s.media),
    journal = useStore(s => s.journal), entities = useStore(s => s.entities), notes = useStore(s => s.notes), plans = useStore(s => s.plans)
  const first = useRef(true)
  useEffect(() => {
    const t = setTimeout(() => {
      const st = useStore.getState()
      const d = pickData(st)
      const fresh = ACHIEVEMENTS.filter(a => !d.achievements[a.id] && a.test(d))
      if (!fresh.length) return
      st.mut(dd => { for (const a of fresh) dd.achievements[a.id] = Date.now() })
      if (!first.current) {
        if (fresh.length > 2) st.toast({ title: `Новых достижений: ${fresh.length}`, text: fresh.map(a => a.title).join(' · '), icon: 'Trophy', kind: 'ach' })
        else for (const a of fresh) st.toast({ title: `Достижение: ${a.title}`, text: a.text, icon: a.icon, kind: 'ach' })
        for (const a of fresh) st.log(`Достижение «${a.title}»`, undefined, 'Trophy')
      }
    }, 900)
    first.current = false
    return () => clearTimeout(t)
  }, [tasks, sessions, media, journal, entities, notes, plans])
}

function useDeadlineAlerts() {
  useEffect(() => {
    const check = () => {
      const key = 'afthormis-alerted-' + dayKey()
      const seen = new Set<string>(JSON.parse(localStorage.getItem(key) || '[]'))
      const hot = hotTasks(pickData(useStore.getState())).filter(x => (x.h === 'fire' || x.h === 'overdue') && !seen.has(x.t.id))
      if (!hot.length) return
      notify(`🔥 Горит задач: ${hot.length}`, hot.slice(0, 3).map(x => x.t.title).join('\n'))
      hot.forEach(x => seen.add(x.t.id))
      localStorage.setItem(key, JSON.stringify([...seen]))
    }
    const t = setTimeout(check, 4000)
    const iv = setInterval(check, 30 * 60_000)
    return () => { clearTimeout(t); clearInterval(iv) }
  }, [])
}

function useReminders() {
  useEffect(() => {
    const check = () => {
      const st = useStore.getState()
      const d = pickData(st)
      const now = Date.now()
      const key = 'afthormis-reminded-' + dayKey()
      const seen = new Set<string>(JSON.parse(localStorage.getItem(key) || '[]'))
      for (const k of [dayKey(), dayKey(now + 864e5)]) for (const o of occurrencesOn(d, k)) {
        if (o.ev.remindMin == null || !o.time) continue
        const start = +occStart(o)
        const id = o.ev.id + k
        if (seen.has(id) || now < start - o.ev.remindMin * 6e4 || now > start + 15 * 6e4) continue
        const mins = Math.round((start - now) / 6e4)
        notify(`⏰ ${o.title}`, `${mins > 0 ? `через ${mins} мин` : 'сейчас'}${o.location ? ` · ${o.location}` : ''}${o.ev.description ? `\n${o.ev.description.slice(0, 120)}` : ''}`)
        st.toast({ title: o.title, text: `${mins > 0 ? `Через ${mins} мин` : 'Начинается сейчас'}${o.location ? ` · ${o.location}` : ''}`, icon: 'AlarmClock' })
        seen.add(id)
      }
      localStorage.setItem(key, JSON.stringify([...seen]))
    }
    const t = setTimeout(check, 3000)
    const iv = setInterval(check, 30_000)
    return () => { clearTimeout(t); clearInterval(iv) }
  }, [])
}

function useAutoLock() {
  useEffect(() => {
    let last = Date.now()
    const bump = () => { last = Date.now() }
    const evs = ['mousemove', 'keydown', 'pointerdown', 'touchstart']
    evs.forEach(e => window.addEventListener(e, bump, { passive: true }))
    const iv = setInterval(() => {
      const st = useStore.getState()
      const l = st.settings.lock
      if (l?.enabled && l.autoLockMin > 0 && !st.locked && Date.now() - last > l.autoLockMin * 6e4) st.setUI({ locked: true })
    }, 15_000)
    return () => { clearInterval(iv); evs.forEach(e => window.removeEventListener(e, bump)) }
  }, [])
}

function Sidebar() {
  const s = useStore()
  const d = pickData(s)
  const lvl = devLevel(d)
  const hot = hotTasks(d).filter(x => x.h === 'fire' || x.h === 'overdue').length
  const inbox = s.notes.filter(n => !n.processed).length
  const counts: Record<string, number | undefined> = { board: s.tasks.filter(t => t.status === 'doing').length || undefined, inbox: inbox || undefined }
  const f = s.focus
  const fp = s.projects.find(p => p.id === f.projectId)
  const today = todayMs(d) + (f.running ? f.activeMs + f.idleMs : 0)
  const groups: [string, string][] = [['main', ''], ['grow', 'Рост'], ['tools', 'Инструменты']]
  const WORK_ONLY = ['dashboard', 'projects', 'project', 'entity', 'board', 'task', 'focus', 'gallery', 'plans', 'stats', 'skills', 'trophies', 'inbox', 'claude']
  const mode = ['fun', 'title'].includes(s.route) ? 'fun' : WORK_ONLY.includes(s.route) ? 'work' : s.settings.mode || 'work'
  return (
    <aside className="side">
      <div className="brand" onClick={() => s.go('dashboard')}>
        <div className="brand-mark"><span>A</span></div>
        <div><div className="brand-name">AFTHORMIS</div><div className="brand-sub">Developer Hub</div></div>
      </div>

      {f.running && fp && (
        <div className="panel" style={{ padding: 12, marginBottom: 6, borderColor: fp.color + '66', cursor: 'pointer' }} onClick={() => s.go('focus')}>
          <div className="row" style={{ gap: 8 }}><span className="live-dot" style={f.paused ? { background: 'var(--warn)', boxShadow: 'none' } : undefined} /><span className="eyebrow" style={{ color: fp.color }}>{f.paused ? 'Пауза' : 'Сейчас в работе'}</span></div>
          <div style={{ fontWeight: 700, marginTop: 4 }}>{fp.name}</div>
          <div className="mono gold" style={{ fontSize: 18, marginTop: 2 }}>{fmtClock(f.activeMs + f.idleMs)}</div>
        </div>
      )}

      <div className="mode-switch">
        <button className={mode === 'work' ? 'on' : ''} onClick={() => { s.setSettings({ mode: 'work' }); s.go('dashboard') }}><BriefIcon size={13} />Работа</button>
        <button className={mode === 'fun' ? 'on' : ''} onClick={() => { s.setSettings({ mode: 'fun' }); s.go('fun', { tab: 'now' }) }}><Popcorn size={13} />Досуг</button>
      </div>

      {mode === 'fun' ? (
        <>
          {FUN_NAV.map(n => {
            const [r, tab] = n.id.split(':')
            const on = tab ? s.route === 'fun' && (s.params.tab || 'now') === tab : s.route === r
            return <button key={n.id} className={`nav-item${on ? ' on' : ''}`} onClick={() => s.go(r, tab ? { tab } : {})}><Icon name={n.icon} size={17} />{n.label}
              {n.id === 'fun:now' && s.titles.filter(t => t.status === 'active').length > 0 && <span className="count">{s.titles.filter(t => t.status === 'active').length}</span>}</button>
          })}
          <div className="nav-label">Сейчас идёт</div>
          {s.titles.filter(t => t.status === 'active').slice(0, 8).map(t => (
            <button key={t.id} className={`nav-item${s.route === 'title' && s.params.id === t.id ? ' on' : ''}`} onClick={() => s.go('title', { id: t.id })}>
              <span className="proj-dot" style={{ background: t.color || 'var(--gold)' }} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
            </button>
          ))}
        </>
      ) : (<>
      {groups.map(([g, label]) => (
        <div key={g}>
          {label && <div className="nav-label">{label}</div>}
          {NAV.filter(n => n.group === g).map(n => (
            <button key={n.id} className={`nav-item${s.route === n.id || (n.id === 'projects' && ['project', 'entity'].includes(s.route)) || (n.id === 'board' && s.route === 'task') ? ' on' : ''}`} onClick={() => s.go(n.id)}>
              <Icon name={n.icon} size={17} />{n.label}
              {n.id === 'board' && hot > 0 ? <span className="count hot">{hot}</span> : counts[n.id] ? <span className="count">{counts[n.id]}</span> : null}
            </button>
          ))}
        </div>
      ))}

      <div className="nav-label">Проекты</div>
      {s.projects.filter(p => p.status !== 'done').map(p => (
        <button key={p.id} className={`nav-item${s.route === 'project' && s.params.id === p.id ? ' on' : ''}`} onClick={() => s.go('project', { id: p.id })}>
          <span className="proj-dot" style={{ background: p.color }} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name.length > 22 ? p.short : p.name}</span>
        </button>
      ))}
      </>)}

      <div style={{ marginTop: 'auto', paddingTop: 16 }}>
        <div className="panel" style={{ padding: 12 }}>
          <div className="row between"><span className="eyebrow">Уровень разработчика</span><b className="gold" style={{ fontFamily: 'var(--head)', fontSize: 18 }}>{lvl.lvl}</b></div>
          <Bar v={lvl.progress * 100} thin style={{ marginTop: 8 }} />
          <div className="row between mute2" style={{ fontSize: 11, marginTop: 6 }}><span>Сегодня {fmtHours(today)}</span><span>до ур. {lvl.next} XP</span></div>
        </div>
      </div>
    </aside>
  )
}

function AfkModal() {
  const s = useStore()
  const f = s.focus
  const fp = s.projects.find(p => p.id === f.projectId)
  const t = s.tasks.find(x => x.id === f.taskId)
  const resolve = (as: 'work' | 'break' | 'pause' | 'stop') => {
    const now = Date.now()
    const base = { afkPrompted: false, idleMs: 0, lastActivity: now }
    if (as === 'work') s.setFocus({ ...base, activeMs: f.activeMs + f.idleMs })
    else s.setFocus({ ...base, breakMs: f.breakMs + f.idleMs, paused: as === 'pause' })
    s.setUI({ afkOpen: false })
    if (as === 'stop') setTimeout(() => s.stopFocus(), 0)
  }
  return (
    <Modal title="Ты здесь?" onClose={() => resolve('break')}>
      <div className="col" style={{ gap: 14 }}>
        <div style={{ fontSize: 16 }}>Ты неактивен уже <b className="gold">{Math.round(f.idleMs / 60000)} мин</b>. Продолжить работу над <b>{fp?.name}</b> или оставить паузу?</div>
        <div className="mute" style={{ fontSize: 13 }}>Без мыши тоже можно работать — смотреть референсы, читать туториал, продумывать механику. Скажи, как засчитать это время.</div>
        {(f.nextStep || t) && <div className="panel" style={{ padding: 12 }}><div className="eyebrow">Следующий шаг</div><div style={{ marginTop: 4 }}>{f.nextStep || t?.title}</div></div>}
        <div className="grid g2">
          <button className="btn gold" onClick={() => resolve('work')}><Briefcase size={15} />Я работал — засчитать</button>
          <button className="btn" onClick={() => resolve('break')}><Coffee size={15} />Это был перерыв</button>
          <button className="btn" onClick={() => resolve('pause')}><Pause size={15} />Поставить на паузу</button>
          <button className="btn danger" onClick={() => resolve('stop')}><Square size={15} />Завершить сессию</button>
        </div>
      </div>
    </Modal>
  )
}

function Topbar() {
  const s = useStore()
  const f = s.focus
  return (
    <div className="topbar">
      <div className="search" onClick={() => s.setUI({ paletteOpen: true })}>
        <Search size={15} /><span className="grow">Поиск, переход или команда…</span><span className="kbd hide-m">Ctrl K</span>
      </div>
      <div className="grow" />
      {f.running ? (
        <div className="row" style={{ gap: 6 }}>
          <span className="mono gold hide-m" style={{ fontSize: 14 }}>{fmtClock(f.activeMs + f.idleMs)}</span>
          <button className="btn sm" onClick={() => s.setFocus({ paused: !f.paused, lastTick: Date.now(), lastActivity: Date.now() })}>{f.paused ? <Play size={13} /> : <Pause size={13} />}</button>
          <button className="btn sm" onClick={() => s.stopFocus()}><Square size={13} /></button>
        </div>
      ) : (
        <button className="btn sm hide-m" onClick={() => s.go('focus')}><Play size={13} />Начать сессию</button>
      )}
      <button className="btn sm" onClick={() => s.go('claude')}><Bot size={14} /><span className="hide-m">Claude</span></button>
      <button className="btn gold sm" onClick={() => s.setUI({ quickOpen: true })}><Zap size={14} /><span className="hide-m">Запись</span><span className="kbd hide-m" style={{ background: 'rgba(0,0,0,.15)', borderColor: 'rgba(0,0,0,.2)', color: '#1B1505' }}>Q</span></button>
    </div>
  )
}

function MobileNav() {
  const s = useStore()
  const fun = s.settings.mode === 'fun'
  const items = fun ? [['fun:now', 'Play', 'Сейчас'], ['fun:library', 'Images', 'Библиотека'], ['recap', 'Sparkles', 'Итоги'], ['journal', 'NotebookPen', 'Дневник'], ['mode', 'Briefcase', 'Работа']]
    : [['dashboard', 'Castle', 'Панель'], ['schedule', 'CalendarCheck', 'Расписание'], ['board', 'Target', 'Задачи'], ['journal', 'NotebookPen', 'Дневник'], ['more', 'Layers', 'Ещё']]
  return (
    <nav className="mobile-nav">
      {items.map(([id, ic, l]) => (
        <button key={id} className={s.route === id.split(':')[0] && (!id.includes(':') || (s.params.tab || 'now') === id.split(':')[1]) ? 'on' : ''} onClick={() => {
          if (id === 'mode') { s.setSettings({ mode: 'work' }); s.go('dashboard') }
          else if (id === 'more') s.go('settings')
          else { const [r, tab] = id.split(':'); s.go(r, tab ? { tab } : {}) }
        }}><Icon name={ic} size={20} />{l}</button>
      ))}
    </nav>
  )
}

export default function App() {
  const s = useStore()
  useFocusEngine()
  useAchievements()
  useDeadlineAlerts()
  useReminders()
  useAutoLock()
  useEffect(() => { initTauri().then(() => startAutoSync()) }, [])
  useEffect(() => {
    if (useStore.getState().settings.autoUpdateCheck === false) return
    const t = setTimeout(() => runCheck(), 6000)
    const iv = setInterval(() => runCheck(), 6 * 3600e3)
    return () => { clearTimeout(t); clearInterval(iv) }
  }, [])
  const theme = useStore(x => x.settings.theme)
  useEffect(() => { applyTheme(theme) }, [theme])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); useStore.getState().setUI({ paletteOpen: true }) }
      else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyN') { e.preventDefault(); useStore.getState().setUI({ quickOpen: true }) }
      else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const st = useStore.getState()
        if (st.quickOpen || st.paletteOpen) return
        if (e.code === 'KeyQ') { e.preventDefault(); st.setUI({ quickOpen: true }) }
        const map: Record<string, string> = { Digit1: 'dashboard', Digit2: 'projects', Digit3: 'board', Digit4: 'schedule', Digit5: 'focus', Digit6: 'journal', Digit7: 'gallery', Digit8: 'stats' }
        if (map[e.code]) st.go(map[e.code])
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const Page = PAGES[s.route] || Dashboard
  if (s.locked) return <LockScreen />
  if (!s.settings.onboarded && !s.projects.length) return <Onboarding />
  return (
    <div className={`app${s.settings.reduceMotion ? ' reduce-motion' : ''}`} data-tauri={isTauri() ? '1' : '0'}>
      <Sidebar />
      <main className="main">
        <Topbar />
        <UpdateBanner />
        <div className="page" key={s.route + JSON.stringify(s.params)}><Page /></div>
      </main>
      <MobileNav />
      {s.route !== 'focus' && <button className="fab" title="Быстрая запись (Q)" onClick={() => s.setUI({ quickOpen: true })}><Feather size={22} /></button>}
      {s.quickOpen && <QuickNote />}
      {s.paletteOpen && <Palette />}
      {s.afkOpen && <AfkModal />}
      <WhatsNew />
      <div className="toasts">
        {s.toasts.slice(-4).map(t => (
          <div key={t.id} className={`toast ${t.kind || ''}`} onClick={() => s.dismiss(t.id)}>
            <div className={t.kind === 'ach' ? 'ach-ico' : ''} style={t.kind === 'ach' ? { width: 36, height: 36, borderColor: 'var(--gold)', color: 'var(--gold)' } : { color: 'var(--gold)' }}><Icon name={t.icon} size={18} /></div>
            <div className="grow"><div style={{ fontWeight: 700 }}>{t.title}</div>{t.text && <div className="mute" style={{ fontSize: 12.5 }}>{t.text}</div>}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
