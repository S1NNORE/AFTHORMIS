import { useEffect, useState } from 'react'
import { Cloud, LogIn, LogOut, RefreshCw, Copy, CheckCircle2, AlertTriangle, ExternalLink, UserPlus } from 'lucide-react'
import { useStore } from '../store'
import { getCfg, setCfg, signIn, signUp, signOut, syncNow, onCloud, cloudState, start, SETUP_SQL, type CloudState } from '../cloud'
import { getSyncKey } from '../sync'
import { ago } from '../util'

export function CloudPanel() {
  const s = useStore()
  const [st, setSt] = useState<CloudState>(cloudState())
  const [cfg, setC] = useState(getCfg() || { url: '', anon: '', auto: true })
  const [email, setEmail] = useState(''), [pw, setPw] = useState('')
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => onCloud(setSt), [])
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 15000); return () => clearInterval(t) }, [])
  const connected = !!getCfg()
  const run = async (f: () => Promise<any>) => { setBusy(true); setMsg(''); try { const r = await f(); if (typeof r === 'string') setMsg(r) } catch (e: any) { setMsg(e.message || String(e)) } setBusy(false) }

  return (
    <div className="panel col" style={{ gap: 12, gridColumn: '1 / -1' }}>
      <div className="row between">
        <div className="h2 row" style={{ fontSize: 13, gap: 7 }}><Cloud size={15} />Облачная синхронизация</div>
        {st.status === 'idle' && <span className="tag" style={{ color: 'var(--ok)' }}><CheckCircle2 size={11} />синхронизировано{st.last ? ` ${ago(st.last)}` : ''}</span>}
        {st.status === 'syncing' && <span className="tag gold" style={{ color: 'var(--gold)' }}><RefreshCw size={11} className="spin" />синхронизирую…</span>}
        {st.status === 'offline' && <span className="tag" style={{ color: 'var(--warn)' }}><AlertTriangle size={11} />нет интернета — изменения сохранены, отправлю при подключении</span>}
        {st.status === 'error' && <span className="tag" style={{ color: 'var(--bad)' }}><AlertTriangle size={11} />ошибка</span>}
      </div>
      <div className="mute" style={{ fontSize: 13 }}>Все устройства, где ты вошёл в один аккаунт, обмениваются изменениями сами — за секунды. На сервер уходит только шифр: данные шифруются ключом аккаунта (блок выше) прямо на устройстве.</div>
      {!getSyncKey() && <div style={{ color: 'var(--warn)', fontSize: 13 }}>Сначала задай ключ аккаунта в блоке «Аккаунт и устройства» — одинаковый на всех устройствах.</div>}

      {!connected ? (
        <>
          <details>
            <summary className="gold" style={{ cursor: 'pointer', fontSize: 13 }}>Как подключить — 5 минут, один раз</summary>
            <ol className="mute" style={{ fontSize: 13, lineHeight: 1.7, paddingLeft: 18 }}>
              <li>Зарегистрируйся на <a className="gold" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com <ExternalLink size={11} /></a> (бесплатно) и создай проект с любым названием.</li>
              <li>Открой <b>SQL Editor</b> → вставь скрипт (кнопка ниже) → <b>Run</b>.</li>
              <li><b>Authentication → Sign In / Providers → Email</b>: выключи <b>Confirm email</b> — тогда не нужно подтверждать почту (необязательно).</li>
              <li><b>Project Settings → API</b>: скопируй <b>Project URL</b> и ключ <b>anon public</b> в поля ниже.</li>
              <li>Нажми «Подключить», затем «Создать аккаунт». На остальных устройствах — те же адрес и ключ, затем «Войти».</li>
            </ol>
            <button className="btn sm" onClick={() => { navigator.clipboard.writeText(SETUP_SQL); s.toast({ title: 'SQL скопирован', text: 'Вставь в Supabase → SQL Editor → Run', icon: 'Copy' }) }}><Copy size={12} />Скопировать SQL-скрипт</button>
          </details>
          <div className="grid g2">
            <label className="field"><span>Project URL</span><input className="input mono" style={{ fontSize: 12.5 }} placeholder="https://xxxx.supabase.co" value={cfg.url} onChange={e => setC({ ...cfg, url: e.target.value })} /></label>
            <label className="field"><span>anon public key</span><input className="input mono" style={{ fontSize: 12.5 }} placeholder="eyJhbGciOi…" value={cfg.anon} onChange={e => setC({ ...cfg, anon: e.target.value })} /></label>
          </div>
          <button className="btn gold" style={{ alignSelf: 'flex-start' }} disabled={!/^https:\/\/.+/.test(cfg.url) || cfg.anon.length < 20} onClick={() => { setCfg(cfg); setSt({ status: 'signed-out' }); tick(x => x + 1) }}><Cloud size={14} />Подключить</button>
        </>
      ) : st.status === 'signed-out' || st.status === 'off' ? (
        <>
          <div className="grid g2">
            <label className="field"><span>Почта</span><input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label className="field"><span>Пароль (мин. 6)</span><input className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label>
          </div>
          <div className="row wrap">
            <button className="btn gold" disabled={busy || !email || pw.length < 6} onClick={() => run(() => signIn(email, pw))}><LogIn size={14} />Войти</button>
            <button className="btn" disabled={busy || !email || pw.length < 6} onClick={() => run(() => signUp(email, pw))}><UserPlus size={14} />Создать аккаунт</button>
            <button className="btn ghost sm" onClick={() => { setCfg(null); setSt({ status: 'off' }); tick(x => x + 1) }}>Сменить проект</button>
          </div>
        </>
      ) : (
        <>
          <div className="row between wrap" style={{ gap: 10 }}>
            <span>Аккаунт: <b className="gold">{st.email}</b>{st.devices ? <span className="mute2"> · последнее изменение с «{st.devices}»</span> : null}</span>
            <div className="row">
              <button className="btn sm" disabled={st.status === 'syncing'} onClick={() => syncNow()}><RefreshCw size={13} />Сейчас</button>
              <button className="btn ghost sm" onClick={() => run(signOut)}><LogOut size={13} />Выйти</button>
            </div>
          </div>
          <label className="row between" style={{ cursor: 'pointer', fontSize: 13 }}><span>Синхронизировать автоматически</span><input type="checkbox" checked={getCfg()?.auto !== false} onChange={e => { setCfg({ ...getCfg()!, auto: e.target.checked }); start() }} style={{ width: 18, height: 18, accentColor: 'var(--gold)' }} /></label>
        </>
      )}
      {(msg || st.error) && <div style={{ fontSize: 13, color: st.status === 'error' || /не|ошиб|invalid/i.test(msg) ? 'var(--bad)' : 'var(--ok)' }}>{msg || st.error}</div>}
    </div>
  )
}
