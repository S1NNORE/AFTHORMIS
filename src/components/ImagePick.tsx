import { ImagePlus, X } from 'lucide-react'
import { useStore } from '../store'
import { putBlob, makeThumb } from '../media'
import { uid, dayKey } from '../util'
import { dominantColor } from '../theme'
import type { CSSProperties, ReactNode } from 'react'

/** Сохраняет картинку как служебное медиа (не засоряет галерею, но синхронизируется между устройствами) */
export async function saveUiImage(f: File, caption = 'обложка') {
  const id = uid()
  await putBlob(id, f)
  const th = await makeThumb(f, 640)
  if (th) await putBlob(id + ':thumb', th)
  useStore.getState().mut(d => {
    d.media.unshift({ id, name: f.name, type: 'image', mime: f.type, tags: ['оформление'], caption, createdAt: Date.now(), takenAt: dayKey(), size: f.size, hidden: true })
  })
  return { id, color: await dominantColor(f) }
}

export function ImagePick({ value, onChange, label = 'Своя картинка', style, children, small }: {
  value?: string; onChange: (id: string | undefined, color?: string) => void; label?: string; style?: CSSProperties; children?: ReactNode; small?: boolean
}) {
  return (
    <span className="row" style={{ gap: 4, ...style }}>
      <label className={`btn ${small ? 'sm' : ''}`} title={label} onClick={e => e.stopPropagation()}>
        <ImagePlus size={small ? 12 : 14} />{children ?? label}
        <input type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; const r = await saveUiImage(f); onChange(r.id, r.color) }} />
      </label>
      {value && <button className={`btn ghost icon ${small ? 'sm' : ''}`} title="Убрать" onClick={e => { e.stopPropagation(); onChange(undefined) }}><X size={12} /></button>}
    </span>
  )
}
