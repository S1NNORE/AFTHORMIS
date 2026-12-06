import { useState } from 'react'
import { Download, Upload, RotateCcw, FolderOpen, Monitor, Smartphone, Lock, KeyRound, RefreshCw, Copy, ShieldCheck, Cloud } from 'lucide-react'
import { hashPin, randomB64 } from '../crypto'
import { getSyncKey, setSyncKey, generateKey, exportSyncFile, importSyncFile, syncFolderNow, startAutoSync } from '../sync'
import { ago } from '../util'
import { DEFAULT_THEME, PRESETS } from '../theme'
import { ImagePick } from '../components/ImagePick'
import { Thumb } from '../components/ui'
import type { Theme } from '../types'
import { Palette } from 'lucide-react'
import { UpdatesPanel } from '../components/Updates'
import { CloudPanel } from '../components/CloudPanel'
import { SafetyPanel } from '../components/SafetyPanel'
import { uploadFiles } from './Gallery'
import { useStore } from '../store'
import { exportBackup, exportMarkdownZip, importBackup, isTauri, pickFolder, changeDataFolder } from '../bridge'
import { NAV } from '../nav'
import { Icon } from '../components/icons'

function Privacy() {
  const s = useStore()
  const l = s.settings.lock
  const [pin, setPin] = useState('')
  const [bpw, setBpw] = useState('')
  return (
    <div className="panel col" style={{ gap: 12 }}>
      <div className="h2 row" style={{ fontSize: 13, gap: 7 }}><ShieldCheck size={15} />Приватность</div>
      <div className="mute" style={{ fontSize: 13 }}>Приложение и твои данные — раздельно. В файлах программы нет ни одной записи: всё лежит в памяти устройства (у Windows — в профиле пользователя). Можно отдавать программу кому угодно — он получит чистый хаб.</div>
      {l?.enabled ? (
        <>
          <div className="row between"><span className="row" style={{ gap: 6 }}><Lock size={14} className="gold" />Вход по PIN включён</span><button className="btn sm" onClick={() => s.setUI({ locked: true })}>Заблокировать сейчас</button></div>
          <label className="field"><span>Автоблокировка при бездействии, мин (0 — выкл)</span><input type="number" min={0} className="input" value={l.autoLockMin} onChange={e => s.setSettings({ lock: { ...l, autoLockMin: +e.target.value } })} /></label>
          <button className="btn danger" onClick={async () => { const p = prompt('Текущий PIN'); if (p && (await hashPin(p, l.salt)) === l.hash) s.setSettings({ lock: undefined }); else if (p) alert('Неверный PIN') }}>Отключить PIN</button>
        </>
      ) : (
        <div className="row"><input type="password" className="input" placeholder="Новый PIN или пароль (мин. 4)" value={pin} onChange={e => setPin(e.target.value)} />
          <button className="btn gold" disabled={pin.length < 4} onClick={async () => { const salt = randomB64(); s.setSettings({ lock: { enabled: true, salt, hash: await hashPin(pin, salt), autoLockMin: 10 } }); setPin(''); s.toast({ title: 'PIN установлен', icon: 'Lock' }) }}><Lock size={14} />Включить</button></div>
      )}
      <div className="sep" style={{ margin: '4px 0' }} />
      <div className="field"><span>Зашифрованный бэкап (AES-256)</span>
        <div className="row"><input type="password" className="input" placeholder="Пароль для файла" value={bpw} onChange={e => setBpw(e.target.value)} />
          <button className="btn" disabled={bpw.length < 4} onClick={() => { exportBackup(true, bpw); setBpw('') }}><Download size={14} />.afth</button></div>
      </div>
    </div>
  )
}

function Devices() {
  const s = useStore()
  const [key, setKey] = useState(getSyncKey())
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const sync = s.settings.sync
  const has = !!getSyncKey()
  return (
    <div className="panel col" style={{ gap: 12 }}>
      <div className="h2 row" style={{ fontSize: 13, gap: 7 }}><RefreshCw size={15} />Аккаунт и устройства</div>
      <div className="mute" style={{ fontSize: 13 }}>Твой аккаунт — это секретный ключ. Введи один и тот же ключ на ПК, телефоне и планшете — и они будут обмениваться данными. Всё шифруется этим ключом, без него данные не прочитать.</div>
      {has && <div className="row between"><span>ID аккаунта</span><b className="mono gold">{sync?.accountId}</b></div>}
      <label className="field"><span>Устройство</span><input className="input" value={s.settings.deviceName || ''} placeholder="Мой ПК / iPhone" onChange={e => s.setSettings({ deviceName: e.target.value })} /></label>
      <div className="field"><span>Ключ аккаунта</span>
        <div className="row">
          <input className="input mono" type={show ? 'text' : 'password'} value={key} placeholder="придумай или сгенерируй" onChange={e => setKey(e.target.value)} />
          <button className="btn icon" title="Показать" onClick={() => setShow(!show)}><KeyRound size={14} /></button>
          <button className="btn icon" title="Копировать" onClick={() => { navigator.clipboard.writeText(key); s.toast({ title: 'Ключ скопирован', text: 'Храни его в надёжном месте', icon: 'KeyRound' }) }}><Copy size={14} /></button>
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <button className="btn sm" onClick={() => { setKey(generateKey()); setShow(true) }}>Сгенерировать</button>
          <button className="btn sm gold" disabled={key.length < 8 || key === getSyncKey()} onClick={async () => { await setSyncKey(key); s.toast({ title: 'Аккаунт подключён', icon: 'ShieldCheck' }); startAutoSync() }}>Сохранить ключ</button>
          {has && <button className="btn sm ghost" onClick={async () => { if (confirm('Отключить это устройство от аккаунта?')) { await setSyncKey(''); setKey('') } }}>Отключить</button>}
        </div>
      </div>
      {has && <>
        {isTauri() && (
          <div className="field"><span className="row" style={{ gap: 5 }}><Cloud size={12} />Облачная папка для автосинхронизации</span>
            <div className="mute2" style={{ fontSize: 12 }}>Папка Google Drive / OneDrive / Dropbox / Syncthing. Каждые 3 минуты хаб кладёт туда свой зашифрованный файл и забирает изменения других устройств.</div>
            <div className="row" style={{ marginTop: 4 }}><div className="code grow" style={{ padding: '7px 10px' }}>{sync?.folder || 'не выбрана'}</div>
              <button className="btn" onClick={async () => { const f = await pickFolder(); if (f) { s.setSettings({ sync: { ...(sync || { withMedia: true }), folder: f } }); startAutoSync() } }}><FolderOpen size={14} /></button></div>
          </div>
        )}
        <label className="row between" style={{ cursor: 'pointer' }}><span>Передавать фото и видео</span><input type="checkbox" checked={sync?.withMedia ?? true} onChange={e => s.setSettings({ sync: { ...(sync || {}), withMedia: e.target.checked } })} style={{ width: 18, height: 18, accentColor: '#D4AF37' }} /></label>
        <div className="row wrap">
          {isTauri() && sync?.folder && <button className="btn gold" disabled={busy} onClick={async () => { setBusy(true); try { const seen = await syncFolderNow(); s.toast({ title: 'Синхронизировано', text: seen.length ? `Получено от: ${seen.join(', ')}` : 'Других устройств пока нет', icon: 'RefreshCw' }) } catch (e: any) { s.toast({ title: 'Ошибка синхронизации', text: e.message, kind: 'warn' }) } setBusy(false) }}><RefreshCw size={14} />Синхронизировать</button>}
          <button className="btn" onClick={() => exportSyncFile().catch(e => s.toast({ title: 'Ошибка', text: e.message, kind: 'warn' }))}><Download size={14} />Файл для другого устройства</button>
          <label className="btn"><Upload size={14} />Принять файл<input type="file" accept=".afsync" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; try { const dev = await importSyncFile(f); s.toast({ title: 'Данные объединены', text: dev.name ? `с устройства «${dev.name}»` : undefined, icon: 'RefreshCw' }) } catch (x: any) { s.toast({ title: 'Не получилось', text: x.message, kind: 'warn' }) } }} /></label>
        </div>
        {sync?.lastSync && <div className="mute2" style={{ fontSize: 12 }}>Последняя синхронизация: {ago(sync.lastSync)}</div>}
        <div className="mute2" style={{ fontSize: 12 }}>Телефон: отправь себе файл (Telegram «Избранное», AirDrop) и нажми «Принять файл». Правки с разных устройств объединяются, ничего не затирается.</div>
      </>}
    </div>
  )
}

function Appearance() {
  const s = useStore()
  const t: Theme = { ...DEFAULT_THEME, ...(s.settings.theme || {}) }
  const set = (p: Partial<Theme>) => s.setSettings({ theme: { ...t, ...p } })
  const C = ({ k, l }: { k: 'accent' | 'text' | 'bg' | 'panel'; l: string }) => (
    <label className="row between" style={{ cursor: 'pointer' }}><span>{l}</span><span className="row" style={{ gap: 8 }}><span className="mono mute2" style={{ fontSize: 12 }}>{t[k]}</span><input type="color" value={t[k]} onChange={e => set({ [k]: e.target.value })} style={{ width: 40, height: 28, border: 0, background: 'none', cursor: 'pointer' }} /></span></label>
  )
  return (
    <div className="panel col" style={{ gap: 12, gridColumn: '1 / -1' }}>
      <div className="h2 row" style={{ fontSize: 13, gap: 7 }}><Palette size={15} />Оформление</div>
      <div className="row wrap" style={{ gap: 8 }}>
        {PRESETS.map(p => (
          <button key={p.name} className="btn sm" onClick={() => set(p.t)} style={{ background: p.t.bg, borderColor: p.t.accent, color: p.t.text }}><i style={{ width: 10, height: 10, borderRadius: 3, background: p.t.accent }} />{p.name}</button>
        ))}
        <button className="btn ghost sm" onClick={() => s.setSettings({ theme: undefined })}>Сбросить</button>
      </div>
      <div className="grid g2">
        <div className="col" style={{ gap: 10 }}>
          <C k="accent" l="Акцентный цвет" />
          <C k="text" l="Цвет текста" />
          <C k="bg" l="Фон" />
          <C k="panel" l="Панели и карточки" />
          <label className="row between"><span>Скругление углов</span><span className="row" style={{ gap: 8 }}><input type="range" min={2} max={24} value={t.radius} onChange={e => set({ radius: +e.target.value })} className="mood" style={{ width: 140 }} /><b className="mono">{t.radius}</b></span></label>
        </div>
        <div className="col" style={{ gap: 10 }}>
          <div className="row between"><span>Своё фоновое изображение</span><ImagePick small value={t.bgImage} onChange={id => set({ bgImage: id })}>{t.bgImage ? 'Сменить' : 'Выбрать файл'}</ImagePick></div>
          {t.bgImage && <div style={{ height: 90, borderRadius: 10, overflow: 'hidden' }}><Thumb id={t.bgImage} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>}
          <div className="row between"><span>Видео на фон</span><span className="row" style={{ gap: 4 }}>
            <label className="btn sm">{t.bgVideo ? 'Сменить видео' : 'Выбрать видео'}<input type="file" accept="video/*" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; const [id] = await uploadFiles([f], { tags: ['оформление'], caption: 'Фон' }); if (id) { s.patch('media', id, { hidden: true }); set({ bgVideo: id }) } }} /></label>
            {t.bgVideo && <button className="btn ghost sm" onClick={() => set({ bgVideo: undefined })}>Убрать</button>}</span></div>
          <div className="mute2" style={{ fontSize: 12 }}>Видео играет без звука по кругу. Лучше короткое (10–30 с) и не очень яркое — затемнение и размытие ниже работают и для него.</div>
          <label className="row between"><span>Затемнение фона</span><span className="row" style={{ gap: 8 }}><input type="range" min={0} max={95} value={t.bgDim} onChange={e => set({ bgDim: +e.target.value })} className="mood" style={{ width: 140 }} /><b className="mono">{t.bgDim}%</b></span></label>
          <label className="row between"><span>Размытие фона</span><span className="row" style={{ gap: 8 }}><input type="range" min={0} max={30} value={t.bgBlur} onChange={e => set({ bgBlur: +e.target.value })} className="mood" style={{ width: 140 }} /><b className="mono">{t.bgBlur}px</b></span></label>
          <div className="mute2" style={{ fontSize: 12 }}>Свои картинки можно поставить и на проекты, персонажей, задачи, события и тайтлы — кнопки «Обложка», «Иконка», «Фон» на их страницах.</div>
        </div>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const s = useStore()
  const set = s.setSettings
  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Settings</div><div className="h1" style={{ marginTop: 6 }}>Настройки</div></div></div>
      <div className="grid g2">
        <div className="panel col" style={{ gap: 14 }}>
          <div className="h2" style={{ fontSize: 13 }}>Профиль</div>
          <label className="field"><span>Как к тебе обращаться</span><input className="input" value={s.settings.userName} onChange={e => set({ userName: e.target.value })} /></label>
          <label className="field"><span>AFK-уведомление через, мин</span><input type="number" className="input" min={5} max={120} value={s.settings.afkMinutes} onChange={e => set({ afkMinutes: +e.target.value || 25 })} /></label>
          <label className="field"><span>Цель работы на день, мин</span><input type="number" className="input" min={15} step={15} value={s.settings.dailyGoalMinutes} onChange={e => set({ dailyGoalMinutes: +e.target.value || 180 })} /></label>
          {[['autoSlideshow', 'Автопоказ скриншотов на панели'], ['reduceMotion', 'Меньше анимаций']].map(([k, l]) => (
            <label key={k} className="row between" style={{ cursor: 'pointer' }}><span>{l}</span><input type="checkbox" checked={(s.settings as any)[k]} onChange={e => set({ [k]: e.target.checked } as any)} style={{ width: 18, height: 18, accentColor: '#D4AF37' }} /></label>
          ))}
        </div>

        <div className="panel col" style={{ gap: 12 }}>
          <div className="h2" style={{ fontSize: 13 }}>Данные</div>
          <div className="mute" style={{ fontSize: 13 }}>Всё хранится локально на этом устройстве — без облака и подписок.{isTauri() ? '' : ' Сейчас это браузерная версия: данные живут в хранилище браузера, делай бэкапы.'}</div>
          {isTauri() && <>
            <div className="field"><span>Папка данных (для Claude Code и бэкапов)</span><div className="code">{s.settings.dataFolder}</div></div>
            <button className="btn" onClick={async () => { const f = await pickFolder(); if (f) await changeDataFolder(f) }}><FolderOpen size={14} />Выбрать папку</button>
          </>}
          <button className="btn" onClick={() => exportMarkdownZip()}><Download size={14} />Экспорт в Markdown для Obsidian</button>
          <button className="btn" onClick={() => exportBackup(true)}><Download size={14} />Полный бэкап (данные + медиа)</button>
          <label className="btn"><Upload size={14} />Восстановить из бэкапа / файла данных<input type="file" accept=".zip,.afth,.json" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (!confirm('Заменить текущие данные данными из файла?')) return; try { await importBackup(f, () => prompt('Пароль от бэкапа')); s.toast({ title: 'Бэкап восстановлен', icon: 'CheckCircle2' }) } catch (err: any) { s.toast({ title: 'Ошибка', text: err.message, kind: 'warn' }) } }} /></label>
          <button className="btn danger" onClick={() => { if (confirm('Удалить ВСЕ данные с этого устройства? Сначала сделай бэкап.')) s.resetData() }}><RotateCcw size={14} />Стереть данные с устройства</button>
        </div>

        <Appearance />
        <UpdatesPanel />
        <Privacy />
        <Devices />
        <CloudPanel />
        <SafetyPanel />

        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Горячие клавиши</div>
          {[['Q', 'Быстрая запись'], ['Ctrl K', 'Поиск и команды'], ['Ctrl Shift N', 'Быстрая запись (из поля ввода)'], ['1 — 8', 'Панель, Проекты, Задачи, Расписание, Фокус, Ежедневник, Галерея, Статистика'], ['Ctrl V', 'Вставить скриншот в галерею (на странице галереи)'], ['← → Пробел', 'Кинотеатр: листать и пауза']].map(([k, l]) => (
            <div key={k} className="row between" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)' }}><span>{l}</span><span className="kbd">{k}</span></div>
          ))}
        </div>

        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Все разделы</div>
          <div className="grid g2" style={{ gap: 6 }}>{NAV.map(n => <button key={n.id} className="nav-item" onClick={() => s.go(n.id)}><Icon name={n.icon} size={16} />{n.label}</button>)}</div>
          <div className="sep" />
          <div className="row mute" style={{ gap: 8, fontSize: 12.5 }}><Monitor size={14} />Windows · <Smartphone size={14} />Android / iOS — один код (Tauri 2)</div>
        </div>
      </div>
    </>
  )
}
