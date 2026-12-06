import { useEffect, useRef, useState } from 'react'
import { Send, Bot, Plus, Trash2, Play, CheckCircle2, Settings2 } from 'lucide-react'
import { useStore } from '../store'
import type { AiSection, AiChat as Chat } from '../types'
import { MD, Empty } from './ui'
import { chat, providerFor, systemPrompt } from '../ai'
import { applyOps, parseOps, runAssistant } from '../assistant'
import { uid } from '../util'

const STARTERS: Record<AiSection, string[]> = {
  general: ['Как мне лучше распределить эту неделю?', 'Что сейчас важнее всего по моим делам?'],
  work: ['Что осталось до беты и в каком порядке делать?', 'Разбей ближайшую цель на задачи на неделю'],
  fun: ['Что посмотреть, учитывая мои оценки?', 'Какие идеи для моей игры можно взять из того, что я оценил выше 8?'],
  mind: ['Какие закономерности видишь в моём настроении и сне?', 'Когда мне лучше всего работать, судя по записям?'],
  refs: ['Сгруппируй мои референсы по темам', 'Что из непросмотренного важнее для текущих задач?'],
  skills: ['Составь план изучения анимации на месяц', 'Какой навык мне сейчас прокачивать в первую очередь?'],
  review: ['Разбери мою неделю и предложи план на следующую', 'Почему я откладываю одни и те же задачи?'],
  body: ['Составь программу на 3 дня в неделю дома с моим инвентарём', 'Сколько мне есть белка и калорий под мою цель?', 'Разбери мои последние тренировки и рекорды'],
}

export function AiChat({ section, compact }: { section: AiSection; compact?: boolean }) {
  const s = useStore()
  const chats = s.aiChats.filter(c => c.section === section).sort((a, b) => b.updatedAt - a.updatedAt)
  const [cur, setCur] = useState<string | undefined>(chats[0]?.id)
  const c = s.aiChats.find(x => x.id === cur)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const prov = providerFor(section)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [c?.messages.length, busy])

  const send = async (text = q) => {
    if (!text.trim() || busy) return
    setErr(''); setQ('')
    let chatObj: Chat | undefined = c
    if (!chatObj) {
      chatObj = { id: uid(), section, title: text.slice(0, 50), messages: [], createdAt: Date.now(), updatedAt: Date.now() }
      s.put('aiChats', chatObj); setCur(chatObj.id)
    }
    const msgs = [...chatObj.messages, { role: 'user' as const, content: text, at: Date.now() }]
    s.patch('aiChats', chatObj.id, { messages: msgs, updatedAt: Date.now() })
    setBusy(true)
    try {
      let answer: string
      if (!prov) answer = runAssistant(text).text + '\n\n_Это локальный помощник без ИИ. Подключи Claude или другую модель в Профиль → ИИ — и я смогу полноценно разбирать твои данные._'
      else answer = await chat(prov, systemPrompt(section), msgs.slice(-20).map(m => ({ role: m.role, content: m.content })))
      s.patch('aiChats', chatObj.id, { messages: [...msgs, { role: 'assistant', content: answer, at: Date.now() }], updatedAt: Date.now() })
    } catch (e: any) { setErr(e.message || String(e)) }
    setBusy(false)
  }

  const apply = (i: number, text: string) => {
    try {
      const r = applyOps(parseOps(text))
      s.toast({ title: `Применено: ${r.ok}`, text: r.log.slice(0, 4).join(' · '), icon: 'Bot' })
      s.patch('aiChats', c!.id, { messages: c!.messages.map((m, k) => k === i ? { ...m, applied: true } : m) })
    } catch (e: any) { s.toast({ title: 'Не получилось применить', text: e.message, kind: 'warn' }) }
  }

  return (
    <div className="grid" style={{ gridTemplateColumns: compact ? '1fr' : 'minmax(200px,260px) minmax(0,1fr)', alignItems: 'start' }}>
      {!compact && (
        <div className="panel" style={{ padding: 12 }}>
          <button className="btn gold" style={{ width: '100%' }} onClick={() => setCur(undefined)}><Plus size={14} />Новый разговор</button>
          <div className="col" style={{ gap: 2, marginTop: 10 }}>
            {chats.map(x => (
              <div key={x.id} className={`nav-item${x.id === cur ? ' on' : ''}`} onClick={() => setCur(x.id)}>
                <span className="grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title}</span>
                <Trash2 size={12} onClick={e => { e.stopPropagation(); if (confirm('Удалить разговор?')) { s.remove('aiChats', x.id); if (cur === x.id) setCur(undefined) } }} />
              </div>
            ))}
          </div>
          <div className="sep" />
          <div className="row mute2" style={{ gap: 6, fontSize: 12 }}><Bot size={13} />{prov ? `${prov.name} · ${prov.model}` : 'ИИ не подключён'}</div>
          <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => s.go('profile', { tab: 'ai' })}><Settings2 size={12} />Настроить ИИ</button>
        </div>
      )}
      <div className="panel" style={{ display: 'flex', flexDirection: 'column', minHeight: compact ? 380 : '60vh' }}>
        <div className="chat grow" style={{ overflowY: 'auto', maxHeight: compact ? 420 : '56vh' }}>
          {!c?.messages.length && (
            <div className="col" style={{ gap: 6 }}>
              <Empty icon="Bot" title={prov ? `Спроси ${prov.name}` : 'Помощник раздела'} text={prov ? 'Я вижу твой профиль и данные этого раздела.' : 'Сейчас работает локальный помощник. Подключи ИИ в профиле, чтобы получать программы, разборы и советы.'} />
              {STARTERS[section].map(x => <button key={x} className="btn" style={{ justifyContent: 'flex-start', fontWeight: 500, whiteSpace: 'normal', textAlign: 'left' }} onClick={() => send(x)}>{x}</button>)}
            </div>
          )}
          {c?.messages.map((m, i) => {
            const hasOps = m.role === 'assistant' && /```(?:json)?\s*\{[\s\S]*"ops"[\s\S]*```/.test(m.content)
            return (
              <div key={i} className={`msg ${m.role === 'user' ? 'me' : 'ai'}`}>
                {m.role === 'user' ? m.content : <MD text={m.content.replace(/```(?:json)?\s*\{[\s\S]*?"ops"[\s\S]*?```/g, '')} />}
                {hasOps && (m.applied
                  ? <div className="row" style={{ gap: 6, color: 'var(--ok)', fontSize: 12.5, marginTop: 8 }}><CheckCircle2 size={13} />Изменения применены</div>
                  : <button className="btn gold sm" style={{ marginTop: 10 }} onClick={() => apply(i, m.content)}><Play size={12} />Применить предложенное</button>)}
              </div>
            )
          })}
          {busy && <div className="msg ai mute">Думаю…</div>}
          {err && <div className="msg ai" style={{ borderColor: 'var(--bad)', color: 'var(--bad)' }}>{err}</div>}
          <div ref={end} />
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <textarea className="input" rows={1} style={{ resize: 'none' }} placeholder="Спроси или попроси…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
          <button className="btn gold" disabled={busy} onClick={() => send()}><Send size={15} /></button>
        </div>
      </div>
    </div>
  )
}
