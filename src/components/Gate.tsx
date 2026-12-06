import { useState } from 'react'
import { Lock, Upload, Sparkles, ShieldCheck } from 'lucide-react'
import { useStore } from '../store'
import { hashPin } from '../crypto'
import { importBackup } from '../bridge'
import { uid } from '../util'

export function LockScreen() {
  const s = useStore()
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  const l = s.settings.lock!
  const tryUnlock = async (p = pin) => {
    if ((await hashPin(p, l.salt)) === l.hash) { s.setUI({ locked: false }); setPin('') }
    else { setErr(true); setPin(''); setTimeout(() => setErr(false), 600) }
  }
  return (
    <div style={{ height: '100%', display: 'grid', placeItems: 'center', background: 'radial-gradient(600px 400px at 50% 30%, rgba(212,175,55,.08), transparent), var(--bg)' }}>
      <div style={{ textAlign: 'center', width: 320 }}>
        <div className="brand-mark" style={{ width: 64, height: 64, margin: '0 auto 26px' }}><span style={{ fontSize: 26 }}>A</span></div>
        <div className="brand-name" style={{ fontSize: 20 }}>AFTHORMIS</div>
        <div className="mute row" style={{ justifyContent: 'center', gap: 6, marginTop: 10 }}><Lock size={14} />Хаб заблокирован</div>
        <input autoFocus type="password" inputMode="numeric" className="input" value={pin} placeholder="PIN или пароль"
          style={{ marginTop: 22, textAlign: 'center', fontSize: 20, letterSpacing: '.3em', animation: err ? 'shake .4s' : undefined, borderColor: err ? 'var(--bad)' : undefined }}
          onChange={e => setPin(e.target.value)} onKeyDown={e => e.key === 'Enter' && tryUnlock()} />
        <button className="btn gold" style={{ width: '100%', marginTop: 12 }} onClick={() => tryUnlock()}>Открыть</button>
      </div>
      <style>{'@keyframes shake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}'}</style>
    </div>
  )
}

export function Onboarding() {
  const s = useStore()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const start = () => {
    s.mut(d => {
      d.settings = { ...d.settings, onboarded: true, userName: name || 'Разработчик' }
      d.activity.unshift({ id: uid(), at: Date.now(), text: 'Хаб создан', icon: 'Sparkles' })
    })
  }
  return (
    <div style={{ height: '100%', overflowY: 'auto', display: 'grid', placeItems: 'center', padding: 20, background: 'radial-gradient(800px 500px at 50% 0%, rgba(212,175,55,.1), transparent), var(--bg)' }}>
      <div className="panel gothic" style={{ width: 'min(560px,100%)', padding: 34 }}>
        <div className="row" style={{ gap: 14 }}><div className="brand-mark" style={{ width: 46, height: 46 }}><span style={{ fontSize: 20 }}>A</span></div><div><div className="brand-name" style={{ fontSize: 18 }}>AFTHORMIS</div><div className="brand-sub">Developer Hub</div></div></div>
        <div className="h1" style={{ fontSize: 22, marginTop: 26 }}>Добро пожаловать</div>
        <div className="mute" style={{ marginTop: 8 }}>Проекты, задачи, расписание, ежедневник и статистика — в одном месте. Все данные хранятся только на твоих устройствах.</div>

        <label className="btn gold" style={{ width: '100%', marginTop: 24, padding: 13 }}>
          <Upload size={16} />{busy ? 'Загружаю…' : 'Открыть файл данных или бэкап'}
          <input type="file" hidden accept=".json,.zip,.afth" onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return
            setBusy(true); setErr('')
            try { await importBackup(f, () => prompt('Пароль от бэкапа')); } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
          }} />
        </label>
        <div className="mute2" style={{ fontSize: 12, marginTop: 6 }}>Например, <span className="mono">AFTHORMIS-старт.json</span> с проектами из Obsidian или бэкап <span className="mono">.zip / .afth</span>.</div>
        {err && <div style={{ color: 'var(--bad)', fontSize: 13, marginTop: 8 }}>{err}</div>}

        <div className="row" style={{ margin: '22px 0', gap: 10 }}><div className="sep grow" style={{ margin: 0 }} /><span className="mute2" style={{ fontSize: 12 }}>или</span><div className="sep grow" style={{ margin: 0 }} /></div>
        <label className="field"><span>Как к тебе обращаться</span><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Имя или ник" /></label>
        <button className="btn" style={{ width: '100%', marginTop: 12, padding: 12 }} onClick={start}><Sparkles size={15} />Начать с чистого листа</button>

        <div className="row mute2" style={{ gap: 8, fontSize: 12, marginTop: 22, alignItems: 'flex-start' }}><ShieldCheck size={15} style={{ flex: 'none', color: 'var(--ok)' }} />В самом приложении нет ни одной твоей записи — можно спокойно отдавать его другим. Данные лежат отдельно, в памяти устройства, и могут быть закрыты PIN-кодом.</div>
      </div>
    </div>
  )
}
