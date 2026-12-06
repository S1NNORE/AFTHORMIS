import { useEffect, useState } from 'react'
import { ShieldCheck, History, GitMerge, RotateCcw, Save, Cloud } from 'lucide-react'
import { useStore } from '../store'
import { listBackups, restoreBackup, snapshot } from '../backups'
import { listServerBackups, restoreServerBackup, cloudState } from '../cloud'
import { fmtDate, ago } from '../util'
import { Modal } from './ui'
import type { SyncConflict } from '../types'

const COLL_RU: Record<string, string> = { tasks: 'Задача', journal: 'Дневник', notes: 'Заметка', entities: 'Персонаж/система', titles: 'Досуг', events: 'Событие', projects: 'Проект', plans: 'План', workouts: 'Тренировка', meals: 'Еда', memories: 'Память', issues: 'Доработка', refs: 'Референс', skills: 'Навык' }

/** Резервные копии и конфликты синхронизации — «не доверять одной копии» */
export function SafetyPanel() {
  const s = useStore()
  const [local, setLocal] = useState<{ key: string; size: number }[]>([])
  const [server, setServer] = useState<{ id: number; version: number; device?: string; saved_at: string }[] | null>(null)
  const [err, setErr] = useState('')
  const [view, setView] = useState<SyncConflict | null>(null)
  const reload = () => listBackups().then(setLocal).catch(() => {})
  useEffect(() => { reload() }, [])
  const cloudOn = cloudState().status !== 'off' && cloudState().status !== 'signed-out'

  const restoreConflict = (c: SyncConflict) => {
    s.put(c.collection as any, { ...c.other })
    s.remove('conflicts', c.id)
    s.toast({ title: 'Версия восстановлена', text: c.title, icon: 'CheckCircle2' })
    setView(null)
  }

  return (
    <div className="panel col" style={{ gap: 12 }}>
      <div className="h2 row" style={{ fontSize: 13, gap: 7 }}><ShieldCheck size={15} color="var(--ok)" />Сохранность данных</div>
      <div className="mute" style={{ fontSize: 13 }}>Данные лежат минимум в двух местах: на устройстве и в ежедневных снимках{cloudOn ? ', плюс зашифрованная история версий в облаке' : ''}. Раз в неделю делай полный бэкап с медиа на флешку или диск.</div>

      <div className="row between"><div className="row" style={{ gap: 6, fontWeight: 700 }}><History size={14} />Снимки на устройстве</div>
        <button className="btn sm" onClick={async () => { await snapshot(true); reload(); s.toast({ title: 'Снимок сохранён', icon: 'CheckCircle2' }) }}><Save size={13} />Сейчас</button></div>
      {local.length ? <div className="col" style={{ gap: 4, maxHeight: 180, overflow: 'auto' }}>{local.map(b => (
        <div key={b.key} className="row between" style={{ fontSize: 13, padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
          <span>{fmtDate(b.key)} <span className="mute2">· {(b.size / 1024).toFixed(0)} КБ</span></span>
          <button className="btn ghost sm" onClick={async () => { if (!confirm(`Вернуть все данные к состоянию на ${fmtDate(b.key)}? Текущее состояние сначала сохранится отдельным снимком.`)) return; await snapshot(true); await restoreBackup(b.key); s.toast({ title: 'Данные восстановлены', icon: 'CheckCircle2' }) }}><RotateCcw size={12} />Вернуть</button>
        </div>))}</div> : <div className="mute2" style={{ fontSize: 12.5 }}>Первый снимок появится через несколько секунд после запуска. Хранятся последние 14 дней{s.settings.dataFolder ? ', на ПК — ещё и 60 файлов в папке backups' : ''}.</div>}

      {cloudOn && <>
        <div className="row between" style={{ marginTop: 6 }}><div className="row" style={{ gap: 6, fontWeight: 700 }}><Cloud size={14} />История в облаке</div>
          <button className="btn sm" onClick={async () => { setErr(''); try { setServer(await listServerBackups()) } catch (e: any) { setErr(e.message) } }}>Показать</button></div>
        {err && <div style={{ fontSize: 12.5, color: 'var(--warn)' }}>{err}</div>}
        {server && (server.length ? <div className="col" style={{ gap: 4, maxHeight: 180, overflow: 'auto' }}>{server.map(b => (
          <div key={b.id} className="row between" style={{ fontSize: 13, padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
            <span>{new Date(b.saved_at).toLocaleString('ru')} <span className="mute2">· v{b.version}{b.device ? ' · ' + b.device : ''}</span></span>
            <div className="row" style={{ gap: 4 }}>
              <button className="btn ghost sm" title="Добавить недостающее, ничего не удаляя" onClick={async () => { await restoreServerBackup(b.id, 'merge'); s.toast({ title: 'Объединено с копией', icon: 'CheckCircle2' }) }}>Объединить</button>
              <button className="btn ghost sm" onClick={async () => { if (!confirm('Полностью заменить данные этой версией на всех устройствах?')) return; await snapshot(true); await restoreServerBackup(b.id, 'replace'); s.toast({ title: 'Версия восстановлена', icon: 'CheckCircle2' }) }}><RotateCcw size={12} /></button>
            </div>
          </div>))}</div> : <div className="mute2" style={{ fontSize: 12.5 }}>Версий пока нет — они копятся по мере синхронизации.</div>)}
      </>}

      <div className="row between" style={{ marginTop: 6 }}><div className="row" style={{ gap: 6, fontWeight: 700 }}><GitMerge size={14} />Конфликты синхронизации{s.conflicts.length ? ` · ${s.conflicts.length}` : ''}</div>
        {s.conflicts.length > 0 && <button className="btn ghost sm" onClick={() => s.conflicts.forEach(c => s.remove('conflicts', c.id))}>Очистить</button>}</div>
      {s.conflicts.length ? <div className="col" style={{ gap: 4, maxHeight: 200, overflow: 'auto' }}>{s.conflicts.map(c => (
        <div key={c.id} className="row between" style={{ fontSize: 13, padding: '4px 0', borderBottom: '1px solid var(--line)', cursor: 'pointer' }} onClick={() => setView(c)}>
          <span className="grow" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><span className="tag" style={{ marginRight: 6 }}>{COLL_RU[c.collection] || c.collection}</span>{c.title}</span>
          <span className="mute2" style={{ fontSize: 11.5, flex: 'none' }}>{ago(c.at)}</span>
        </div>))}</div>
        : <div className="mute2" style={{ fontSize: 12.5 }}>Если одну и ту же запись изменить на ПК и на телефоне между синхронизациями, останется более свежая правка, а вторая версия сохранится здесь — ничего не теряется.</div>}

      {view && <Modal title={`${COLL_RU[view.collection] || view.collection}: ${view.title}`} onClose={() => setView(null)} foot={<>
        <button className="btn" onClick={() => { s.remove('conflicts', view.id); setView(null) }}>Оставить как есть</button>
        <button className="btn gold" onClick={() => restoreConflict(view)}>Вернуть эту версию</button></>}>
        <div className="mute" style={{ fontSize: 13, marginBottom: 10 }}>Сейчас сохранена правка {view.kept === 'local' ? 'с этого устройства' : 'с другого устройства'}. Ниже — версия, которая проиграла:</div>
        <pre className="code" style={{ maxHeight: 360, overflow: 'auto', fontSize: 11.5, whiteSpace: 'pre-wrap' }}>{JSON.stringify(view.other, (k, v) => k === 'history' && Array.isArray(v) ? `[${v.length} записей]` : v, 2)}</pre>
      </Modal>}
    </div>
  )
}
