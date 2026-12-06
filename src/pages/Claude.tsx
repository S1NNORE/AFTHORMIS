import { useState, useRef, useEffect } from 'react'
import { Send, Copy, Download, Bot, FolderOpen, Play, CheckCircle2, FileJson } from 'lucide-react'
import { useStore, pickData } from '../store'
import { MD, Seg } from '../components/ui'
import { runAssistant, buildContext, CLAUDE_MD, parseOps, applyOps } from '../assistant'
import { download } from '../util'
import { isTauri, pickFolder, changeDataFolder } from '../bridge'

const SUGGEST = [
  'Добавил Кайто. Модель, способности и основные анимации готовы. Осталось сделать VFX, SFX и баланс',
  'Покажи, что осталось сделать до первого закрытого тестирования',
  'Что горит?',
  'Отчёт за неделю',
  'Сколько часов по проектам?',
  'Рин: переделать рывок до пятницы !!',
]

interface Msg { me: boolean; text: string; actions?: string[] }

export default function Claude() {
  const s = useStore()
  const [tab, setTab] = useState<'chat' | 'bridge'>('chat')
  const [msgs, setMsgs] = useState<Msg[]>([{ me: false, text: 'Я локальный помощник хаба — работаю без интернета. Пиши как обычно: «Добавил X, Y готово, осталось Z», «что осталось до беты», «что горит», «отчёт за неделю». А для полноценного Claude — вкладка «Мост с Claude Code».' }])
  const [q, setQ] = useState('')
  const [ops, setOps] = useState('')
  const [opsLog, setOpsLog] = useState<string[]>([])
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])

  const send = (text = q) => {
    if (!text.trim()) return
    const r = runAssistant(text)
    setMsgs(m => [...m, { me: true, text }, { me: false, text: r.text, actions: r.actions }])
    setQ('')
  }
  const ctx = () => buildContext(pickData(useStore.getState()))
  const prompt = () => `${CLAUDE_MD}\n\n---\n\n${ctx()}\n\n---\n\nОтветь на мой запрос. Если нужно что-то изменить в хабе — в конце дай JSON-блок \`{"ops":[...]}\` по формату выше, я вставлю его во вкладку «Мост».\n\nЗапрос: `

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">AI-помощник разработки</div><div className="h1" style={{ marginTop: 6 }}>Claude</div></div>
        <Seg value={tab} onChange={setTab} options={[['chat', 'Помощник'], ['bridge', 'Мост с Claude Code']]} />
      </div>

      {tab === 'chat' && (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)' }}>
          <div className="panel" style={{ display: 'flex', flexDirection: 'column', minHeight: '64vh' }}>
            <div className="chat grow" style={{ overflowY: 'auto', maxHeight: '58vh', paddingRight: 4 }}>
              {msgs.map((m, i) => (
                <div key={i} className={`msg ${m.me ? 'me' : 'ai'}`}>
                  {m.me ? m.text : <MD text={m.text} />}
                  {m.actions && <div className="col" style={{ gap: 3, marginTop: 8 }}>{m.actions.map((a, k) => <div key={k} className="row" style={{ gap: 6, fontSize: 12.5, color: 'var(--ok)' }}><CheckCircle2 size={12} />{a}</div>)}</div>}
                </div>
              ))}
              <div ref={end} />
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <input className="input" placeholder="Напиши, что сделал или что нужно…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
              <button className="btn gold" onClick={() => send()}><Send size={15} /></button>
            </div>
          </div>
          <div className="col" style={{ gap: 16 }}>
            <div className="panel">
              <div className="h2" style={{ fontSize: 13, marginBottom: 10 }}>Попробуй</div>
              <div className="col" style={{ gap: 6 }}>{SUGGEST.map(x => <button key={x} className="btn" style={{ justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'left', fontWeight: 500 }} onClick={() => send(x)}>{x}</button>)}</div>
            </div>
            <div className="panel">
              <div className="h2" style={{ fontSize: 13, marginBottom: 8 }}>Спросить настоящего Claude</div>
              <div className="mute" style={{ fontSize: 13 }}>Скопирует инструкцию + полный снимок всех дел. Вставь в чат с Claude и допиши вопрос — ответ с изменениями вставишь в «Мост».</div>
              <button className="btn" style={{ marginTop: 10, width: '100%' }} onClick={() => { navigator.clipboard.writeText(prompt()); s.toast({ title: 'Скопировано', text: 'Вставь в чат с Claude', icon: 'Bot' }) }}><Copy size={14} />Скопировать запрос с контекстом</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'bridge' && (
        <div className="grid g2">
          <div className="col" style={{ gap: 16 }}>
            <div className="panel gothic">
              <div className="h2" style={{ fontSize: 13, marginBottom: 10 }}>Claude Code ↔ хаб</div>
              {isTauri() ? (
                <>
                  <div className="mute" style={{ fontSize: 13 }}>Хаб держит снимок данных в папке и каждые 4 секунды проверяет <span className="mono">inbox/</span>. Подключи Claude Code к этой папке — он читает <span className="mono">AFTHORMIS_CONTEXT.md</span> и пишет изменения в inbox.</div>
                  <div className="code" style={{ marginTop: 10 }}>{s.settings.dataFolder}</div>
                  <div className="row" style={{ marginTop: 10 }}>
                    <button className="btn" onClick={async () => { const f = await pickFolder(); if (f) { await changeDataFolder(f); s.toast({ title: 'Папка данных изменена', icon: 'FolderOpen' }) } }}><FolderOpen size={14} />Сменить папку</button>
                    <button className="btn" onClick={() => navigator.clipboard.writeText(`cd "${s.settings.dataFolder}" && claude`)}><Copy size={14} />Команда запуска</button>
                  </div>
                </>
              ) : (
                <div className="mute" style={{ fontSize: 13 }}>В десктоп-версии (Tauri) хаб сам пишет данные в папку <span className="mono">Документы/AFTHORMIS</span>, а Claude Code меняет их через <span className="mono">inbox/</span> — автоматически, без копирования. Здесь, в браузере, — вручную: скачай контекст и вставь ответ ниже.</div>
              )}
              <div className="row wrap" style={{ marginTop: 12 }}>
                <button className="btn" onClick={() => { navigator.clipboard.writeText(ctx()); s.toast({ title: 'Контекст скопирован', icon: 'Copy' }) }}><Copy size={14} />Копировать контекст</button>
                <button className="btn" onClick={() => download('AFTHORMIS_CONTEXT.md', ctx())}><Download size={14} />AFTHORMIS_CONTEXT.md</button>
                <button className="btn" onClick={() => download('CLAUDE.md', CLAUDE_MD)}><Download size={14} />CLAUDE.md</button>
              </div>
            </div>
            <div className="panel">
              <div className="h2 row" style={{ fontSize: 13, marginBottom: 10, gap: 7 }}><FileJson size={14} />Применить ответ Claude</div>
              <textarea className="textarea mono" style={{ fontSize: 12, minHeight: 180 }} placeholder={'{ "ops": [ { "op": "checkEntity", "entity": "Кайто", "items": ["Модель"] } ] }\n\nМожно вставить весь ответ — хаб найдёт JSON-блок сам.'} value={ops} onChange={e => setOps(e.target.value)} />
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn gold" disabled={!ops.trim()} onClick={() => {
                  try { const r = applyOps(parseOps(ops)); setOpsLog(r.log); s.toast({ title: `Применено: ${r.ok}`, icon: 'Bot' }); setOps('') }
                  catch (e: any) { setOpsLog([`✗ Не получилось прочитать JSON: ${e.message}`]) }
                }}><Play size={14} />Применить</button>
              </div>
              {opsLog.length > 0 && <div className="code" style={{ marginTop: 10 }}>{opsLog.join('\n')}</div>}
            </div>
          </div>
          <div className="panel">
            <div className="row between" style={{ marginBottom: 10 }}><div className="h2" style={{ fontSize: 13 }}>Что видит Claude</div><Bot size={16} className="gold" /></div>
            <div className="code" style={{ maxHeight: '70vh' }}>{ctx()}</div>
          </div>
        </div>
      )}
    </>
  )
}
