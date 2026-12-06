import { useState, useRef, useEffect } from 'react'
import { Plus, Send, Trash2, Pin, Repeat2, ImagePlus } from 'lucide-react'
import { useStore } from '../store'
import { Empty, Thumb } from '../components/ui'
import { fmtDate, fmtTime, dayKey } from '../util'
import { uploadFiles } from './Gallery'

const STARTERS = [
  'Чего я на самом деле боюсь в этом проекте?',
  'Почему я откладываю эту задачу?',
  'Что бы я посоветовал другу на моём месте?',
  'Каким я хочу быть через год?',
  'Что сегодня дало энергию, а что забрало?',
]

export default function SelfChats() {
  const s = useStore()
  const [cur, setCur] = useState<string | undefined>(s.chats[0]?.id)
  const [text, setText] = useState('')
  const [side, setSide] = useState<'me' | 'self'>('me')
  const end = useRef<HTMLDivElement>(null)
  const chat = s.chats.find(c => c.id === cur)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [chat?.messages.length])

  const send = () => {
    if (!text.trim() || !chat) return
    s.addMessage(chat.id, { side, text: text.trim() })
    setText('')
    setSide(side === 'me' ? 'self' : 'me')
  }
  const list = s.chats.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt)

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(240px,320px) minmax(0,1fr)', alignItems: 'start' }}>
      <div className="panel">
        <button className="btn gold" style={{ width: '100%' }} onClick={() => { const c = s.addChat(); setCur(c.id) }}><Plus size={14} />Новый разговор</button>
        <div className="col" style={{ gap: 2, marginTop: 12 }}>
          {list.map(c => (
            <div key={c.id} className={`nav-item${c.id === cur ? ' on' : ''}`} onClick={() => setCur(c.id)}>
              {c.pinned && <Pin size={12} />}
              <div className="grow" style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</div>
                <div className="mute2" style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.messages[c.messages.length - 1]?.text || 'пусто'}</div>
              </div>
              <span className="count">{fmtDate(c.updatedAt)}</span>
            </div>
          ))}
        </div>
        {!list.length && <div className="mute2" style={{ fontSize: 12.5, marginTop: 10 }}>Отдельно от записей дня: разговоры с собой на одну тему. Пишешь от себя — отвечаешь как «внутренний голос».</div>}
      </div>

      {chat ? (
        <div className="panel gothic" style={{ display: 'flex', flexDirection: 'column', minHeight: '68vh' }}>
          <div className="row" style={{ gap: 8, marginBottom: 12 }}>
            <input className="h3 grow" value={chat.title} onChange={e => s.updateChat(chat.id, { title: e.target.value })} style={{ background: 'none', border: 0, outline: 'none', fontSize: 17 }} />
            <input className="input" style={{ width: 170, padding: '5px 10px', fontSize: 12 }} value={chat.selfName || ''} placeholder="Имя второго голоса" onChange={e => s.updateChat(chat.id, { selfName: e.target.value })} />
            <button className="btn ghost icon sm" title="Закрепить" onClick={() => s.updateChat(chat.id, { pinned: !chat.pinned })}><Pin size={14} fill={chat.pinned ? 'var(--gold)' : 'none'} /></button>
            <button className="btn ghost icon sm" onClick={() => { if (confirm('Удалить разговор?')) { s.deleteChat(chat.id); setCur(undefined) } }}><Trash2 size={14} /></button>
          </div>
          <div className="chat grow" style={{ overflowY: 'auto', maxHeight: '58vh' }}>
            {!chat.messages.length && (
              <div className="col" style={{ gap: 6 }}>
                <div className="mute" style={{ fontSize: 13 }}>С чего начать:</div>
                {STARTERS.map(x => <button key={x} className="btn" style={{ justifyContent: 'flex-start', fontWeight: 500 }} onClick={() => { s.addMessage(chat.id, { side: 'me', text: x }); if (chat.title === 'Разговор с собой') s.updateChat(chat.id, { title: x.slice(0, 48) }); setSide('self') }}>{x}</button>)}
              </div>
            )}
            {chat.messages.map((m, i) => {
              const newDay = i === 0 || dayKey(chat.messages[i - 1].at) !== dayKey(m.at)
              return (
                <div key={m.id} style={{ display: 'contents' }}>
                  {newDay && <div className="eyebrow" style={{ textAlign: 'center', margin: '6px 0' }}>{fmtDate(m.at)}</div>}
                  <div className={`msg ${m.side === 'me' ? 'me' : 'ai'}`} style={m.side === 'self' ? { borderColor: 'rgba(155,123,255,.35)', background: 'rgba(155,123,255,.08)' } : undefined}
                    onDoubleClick={() => confirm('Удалить сообщение?') && s.deleteMessage(chat.id, m.id)}>
                    <div className="mute2" style={{ fontSize: 10.5, marginBottom: 3 }}>{m.side === 'me' ? 'Я' : chat.selfName || 'Внутренний голос'} · {fmtTime(m.at)}</div>
                    {m.text}
                    {m.mediaIds?.map(id => <div key={id} style={{ marginTop: 6, borderRadius: 8, overflow: 'hidden', maxWidth: 260 }}><Thumb id={id} style={{ width: '100%', display: 'block' }} /></div>)}
                  </div>
                </div>
              )
            })}
            <div ref={end} />
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" title="Сменить сторону" onClick={() => setSide(side === 'me' ? 'self' : 'me')} style={side === 'self' ? { borderColor: '#9B7BFF', color: '#B9A4FF' } : { borderColor: 'var(--gold)', color: 'var(--gold2)' }}><Repeat2 size={14} />{side === 'me' ? 'Я' : (chat.selfName || 'Голос').split(' ')[0]}</button>
            <textarea className="input" rows={1} style={{ resize: 'none' }} placeholder={side === 'me' ? 'Пишу от себя…' : 'Отвечаю себе…'} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
            <label className="btn icon"><ImagePlus size={15} /><input type="file" accept="image/*" hidden onChange={async e => { const ids = await uploadFiles(e.target.files!, { tags: ['мысли'] }); s.addMessage(chat.id, { side, text: text || '📎', mediaIds: ids }); setText('') }} /></label>
            <button className="btn gold" onClick={send}><Send size={15} /></button>
          </div>
          <div className="mute2" style={{ fontSize: 11, marginTop: 6 }}>Сторона меняется сама после каждого сообщения · двойной клик — удалить</div>
        </div>
      ) : <div className="panel"><Empty icon="Brain" title="Выбери или начни разговор" text="Разговор с собой помогает разложить мысли по полочкам." /></div>}
    </div>
  )
}
