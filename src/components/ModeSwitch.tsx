import { useState } from 'react'
import { Check, Settings2, X } from 'lucide-react'
import { useStore } from '../store'
import { getModes, activeMode } from '../modes'
import { Icon } from './icons'
import { Modal } from './ui'
import { TASK_CATEGORIES, type WorkMode } from '../types'

export function ModeSwitch() {
  const s = useStore()
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const m = activeMode(s.settings)
  const set = (id?: string) => {
    s.setSettings({ activeMode: id })
    const mm = id ? getModes(s.settings).find(x => x.id === id) : undefined
    if (mm?.projectIds[0]) s.setSettings({ activeProjectId: mm.projectIds[0] })
    s.log(mm ? `Режим: ${mm.name}` : 'Режим выключен', undefined, mm?.icon || 'Circle')
    setOpen(false)
  }
  return (
    <div style={{ position: 'relative' }}>
      <button className="btn sm" style={m ? { borderColor: m.color + '88', color: m.color } : undefined} onClick={() => setOpen(!open)} title="Режим работы">
        <Icon name={m?.icon || 'Compass'} size={14} /><span className="hide-m">{m?.name || 'Режим'}</span>
      </button>
      {open && <>
        <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setOpen(false)} />
        <div className="panel" style={{ position: 'absolute', right: 0, top: 40, zIndex: 41, width: 300, maxWidth: 'calc(100vw - 24px)', padding: 8, background: 'var(--bg2)', boxShadow: 'var(--shadow)' }}>
          {getModes(s.settings).map(x => (
            <div key={x.id} className="mode-item" onClick={() => set(x.id)}>
              <span className="mode-ic" style={{ background: x.color + '22', color: x.color }}><Icon name={x.icon} size={16} /></span>
              <div className="grow"><div style={{ fontWeight: 700 }}>{x.name}</div><div className="mute2" style={{ fontSize: 11.5, lineHeight: 1.3 }}>{x.tip}</div></div>
              {m?.id === x.id && <Check size={15} className="gold" />}
            </div>
          ))}
          <div className="row" style={{ marginTop: 6, gap: 6 }}>
            {m && <button className="btn sm grow" onClick={() => set(undefined)}><X size={13} />Без режима</button>}
            <button className="btn sm grow" onClick={() => { setEdit(true); setOpen(false) }}><Settings2 size={13} />Настроить</button>
          </div>
        </div>
      </>}
      {edit && <ModeEditor onClose={() => setEdit(false)} />}
    </div>
  )
}

export function ModeEditor({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [list, setList] = useState<WorkMode[]>(structuredClone(getModes(s.settings)))
  const up = (i: number, p: Partial<WorkMode>) => setList(list.map((m, j) => j === i ? { ...m, ...p } : m))
  const tog = <T,>(arr: T[], v: T) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]
  return (
    <Modal wide title="Режимы работы" onClose={onClose} foot={<><button className="btn" onClick={() => { s.setSettings({ modes: undefined }); onClose() }}>По умолчанию</button><button className="btn gold" onClick={() => { s.setSettings({ modes: list }); onClose() }}>Сохранить</button></>}>
      <div className="mute" style={{ fontSize: 13, marginBottom: 12 }}>Режим не запрещает ничего — он просто выводит нужное вперёд: на панели, в задачах и в фокусе. Первый выбранный проект становится главным.</div>
      <div className="col" style={{ gap: 14 }}>
        {list.map((m, i) => (
          <div key={m.id} className="panel" style={{ borderColor: m.color + '55', padding: 14 }}>
            <div className="row" style={{ gap: 8 }}>
              <Icon name={m.icon} size={18} color={m.color} />
              <input className="input" style={{ fontWeight: 700, flex: 1 }} value={m.name} onChange={e => up(i, { name: e.target.value })} />
              <input type="color" value={m.color} onChange={e => up(i, { color: e.target.value })} style={{ width: 36, height: 32, border: 0, background: 'none' }} />
              <label className="row mute" style={{ gap: 5, fontSize: 12 }}><input type="checkbox" checked={m.quiet} onChange={e => up(i, { quiet: e.target.checked })} />тихо</label>
            </div>
            <input className="input" style={{ marginTop: 8, fontSize: 13 }} value={m.tip} onChange={e => up(i, { tip: e.target.value })} />
            <div className="eyebrow" style={{ marginTop: 10 }}>Проекты в приоритете</div>
            <div className="row wrap" style={{ gap: 5, marginTop: 5 }}>{s.projects.map(p => <span key={p.id} className={`pick${m.projectIds.includes(p.id) ? ' on' : ''}`} onClick={() => up(i, { projectIds: tog(m.projectIds, p.id) })}>{m.projectIds[0] === p.id ? '★ ' : ''}{p.short || p.name}</span>)}</div>
            <div className="eyebrow" style={{ marginTop: 10 }}>Разделы задач</div>
            <div className="row wrap" style={{ gap: 5, marginTop: 5 }}>{TASK_CATEGORIES.map(c => <span key={c} className={`pick${m.categories.includes(c) ? ' on' : ''}`} onClick={() => up(i, { categories: tog(m.categories, c) })}>{c}</span>)}</div>
          </div>
        ))}
      </div>
    </Modal>
  )
}
