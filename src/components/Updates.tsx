import { useEffect, useState } from 'react'
import { Download, RefreshCw, Sparkles, X, CheckCircle2 } from 'lucide-react'
import { useStore } from '../store'
import { Modal, Bar } from './ui'
import { checkForUpdate, installUpdate, APP_VERSION, type UpdateInfo, type Progress } from '../updater'
import { CHANGELOG } from '../changelog'
import { isTauri } from '../bridge'

let lastInfo: UpdateInfo | null = null
const listeners = new Set<(u: UpdateInfo | null) => void>()
export async function runCheck(silent = true) {
  try { lastInfo = await checkForUpdate() } catch (e: any) { if (!silent) throw e; lastInfo = null }
  listeners.forEach(f => f(lastInfo))
  return lastInfo
}
export function useUpdate() {
  const [u, setU] = useState<UpdateInfo | null>(lastInfo)
  useEffect(() => { listeners.add(setU); return () => { listeners.delete(setU) } }, [])
  return u
}

const fmtMB = (b?: number) => b ? (b / 1024 / 1024).toFixed(1) + ' МБ' : ''

export function UpdateModal({ info, onClose }: { info: UpdateInfo; onClose: () => void }) {
  const [p, setP] = useState<Progress | null>(null)
  const [err, setErr] = useState('')
  const lines = info.notes.split('\n').map(l => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean)
  return (
    <Modal title={`Версия ${info.version}`} onClose={() => !p && onClose()} foot={!p ? <>
      <button className="btn ghost" onClick={onClose}>Позже</button>
      {isTauri() ? <button className="btn gold" onClick={async () => { setErr(''); try { await installUpdate(setP) } catch (e: any) { setErr(e.message || String(e)); setP(null) } }}><Download size={15} />Обновить сейчас</button>
        : <button className="btn gold" onClick={async () => { try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update() } catch {} location.reload() }}><Download size={15} />Обновить сейчас</button>}
    </> : undefined}>
      <div className="row" style={{ gap: 10, marginBottom: 12 }}><span className="tag">сейчас {APP_VERSION}</span>→<span className="tag gold" style={{ color: 'var(--gold)' }}>{info.version}</span>{info.date && <span className="mute2" style={{ fontSize: 12 }}>{new Date(info.date).toLocaleDateString('ru-RU')}</span>}</div>
      <div className="eyebrow" style={{ marginBottom: 8 }}>Что нового</div>
      <div className="col" style={{ gap: 6 }}>{(lines.length ? lines : ['Исправления и улучшения']).map((l, i) => <div key={i} className="row" style={{ gap: 8, alignItems: 'flex-start' }}><Sparkles size={13} className="gold" style={{ marginTop: 3, flex: 'none' }} /><span>{l}</span></div>)}</div>
      {p && (
        <div style={{ marginTop: 18 }}>
          <div className="row between" style={{ marginBottom: 6, fontSize: 13 }}>
            <span>{p.phase === 'download' ? 'Скачиваю…' : p.phase === 'install' ? 'Устанавливаю…' : 'Перезапускаю…'}</span>
            <span className="mono mute">{fmtMB(p.got)}{p.total ? ` / ${fmtMB(p.total)}` : ''}</span>
          </div>
          <Bar v={p.total ? (p.got / p.total) * 100 : p.phase === 'download' ? 30 : 100} />
          <div className="mute2" style={{ fontSize: 12, marginTop: 8 }}>Твои данные не трогаются — они хранятся отдельно от программы.</div>
        </div>
      )}
      {err && <div style={{ color: 'var(--bad)', marginTop: 12, fontSize: 13 }}>Не получилось: {err}</div>}
    </Modal>
  )
}

/** Плашка сверху, когда вышло обновление */
export function UpdateBanner() {
  const u = useUpdate()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState('')
  if (!u || hidden === u.version) return null
  return (
    <>
      <div className="row" style={{ gap: 10, padding: '8px 14px', margin: '0 0 0', background: 'linear-gradient(90deg, var(--gold-dim), transparent)', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
        <Sparkles size={15} className="gold" /><span className="grow">Доступна версия <b className="gold">{u.version}</b></span>
        <button className="btn gold sm" onClick={() => setOpen(true)}><Download size={13} />Обновить</button>
        <button className="btn ghost icon sm" onClick={() => setHidden(u.version)}><X size={13} /></button>
      </div>
      {open && <UpdateModal info={u} onClose={() => setOpen(false)} />}
    </>
  )
}

/** Окно «Что нового» после установки обновления */
export function WhatsNew() {
  const [show, setShow] = useState(() => localStorage.getItem('afthormis-just-updated') === '1')
  if (!show) return null
  const r = CHANGELOG[0]
  const close = () => { localStorage.removeItem('afthormis-just-updated'); setShow(false) }
  return (
    <Modal title={`Обновлено до ${APP_VERSION}`} onClose={close} foot={<button className="btn gold" onClick={close}>Отлично</button>}>
      <div className="col" style={{ gap: 6 }}>{(r?.version === APP_VERSION ? r.notes : ['Исправления и улучшения']).map((l, i) => <div key={i} className="row" style={{ gap: 8 }}><CheckCircle2 size={14} color="var(--ok)" />{l}</div>)}</div>
    </Modal>
  )
}

export function UpdatesPanel() {
  const s = useStore()
  const u = useUpdate()
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const auto = s.settings.autoUpdateCheck ?? true
  return (
    <div className="panel col" style={{ gap: 12 }}>
      <div className="h2 row" style={{ fontSize: 13, gap: 7 }}><RefreshCw size={15} />Обновления</div>
      <div className="row between"><span>Установлена версия</span><b className="mono gold">{APP_VERSION}</b></div>
      {u ? <div className="row between"><span>Доступна <b className="gold">{u.version}</b></span><button className="btn gold sm" onClick={() => setOpen(true)}><Download size={13} />Обновить</button></div>
        : <div className="row"><button className="btn" disabled={busy} onClick={async () => { setBusy(true); setMsg(''); try { const r = await runCheck(false); setMsg(r ? '' : 'У тебя последняя версия ✓') } catch (e: any) { setMsg('Не удалось проверить: ' + (e.message || e)) } setBusy(false) }}><RefreshCw size={14} className={busy ? 'spin' : ''} />{busy ? 'Проверяю…' : 'Проверить обновления'}</button><span className="mute" style={{ fontSize: 13 }}>{msg}</span></div>}
      <label className="row between" style={{ cursor: 'pointer' }}><span>Проверять при запуске и раз в 6 часов</span><input type="checkbox" checked={auto} onChange={e => s.setSettings({ autoUpdateCheck: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--gold)' }} /></label>
      {!isTauri() && <div className="mute2" style={{ fontSize: 12 }}>Веб-версия обновляется сама при следующем открытии. Кнопка «Обновить» перезагружает её сразу.</div>}
      <div className="sep" style={{ margin: '4px 0' }} />
      <div className="eyebrow">На телефон и любой компьютер</div>
      <a className="mono gold" style={{ fontSize: 13 }} href="https://s1nnore.github.io/AFTHORMIS/" target="_blank" rel="noreferrer">s1nnore.github.io/AFTHORMIS</a>
      <div className="mute2" style={{ fontSize: 12 }}>iPhone: открой в Safari → «Поделиться» → «На экран Домой». Android: Chrome → ⋮ → «Установить приложение». Данные хранятся на каждом устройстве отдельно — переносятся через «Аккаунт и устройства».</div>
      <details>
        <summary className="mute" style={{ cursor: 'pointer', fontSize: 13 }}>История версий</summary>
        <div className="col" style={{ gap: 12, marginTop: 10 }}>{CHANGELOG.map(r => <div key={r.version}><b className="mono">{r.version}</b> <span className="mute2" style={{ fontSize: 12 }}>{r.date}</span>{r.notes.map((n, i) => <div key={i} className="mute" style={{ fontSize: 12.5 }}>• {n}</div>)}</div>)}</div>
      </details>
      {open && u && <UpdateModal info={u} onClose={() => setOpen(false)} />}
    </div>
  )
}
