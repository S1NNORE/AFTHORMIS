import { useState } from 'react'
import { Plus, X, Bot, KeyRound, ExternalLink, ShieldCheck, User } from 'lucide-react'
import { useStore } from '../store'
import { Seg, Thumb, Empty } from '../components/ui'
import { ImagePick } from '../components/ImagePick'
import type { Profile, AiProvider, AiSection } from '../types'
import { uid } from '../util'
import { PRESET_PROVIDERS, getKey, setKey, chat } from '../ai'
import { AiChat } from '../components/AiChat'
import { dailyKcal } from '../fitness-data'

const EMPTY: Profile = { socials: [], custom: [] }
const PLATFORMS = ['YouTube', 'TikTok', 'Instagram', 'Telegram', 'Twitch', 'X / Twitter', 'Discord', 'Roblox', 'Steam', 'itch.io', 'GitHub', 'VK', 'Другое']
export const SECTIONS: [AiSection, string][] = [['general', 'Общий'], ['work', 'Работа / учёба'], ['fun', 'Досуг'], ['mind', 'Ментальное'], ['refs', 'Референсы'], ['skills', 'Навыки'], ['body', 'Тело и питание']]

function F({ label, children, wide }: { label: string; children: any; wide?: boolean }) {
  return <label className="field" style={wide ? { gridColumn: '1 / -1' } : undefined}><span>{label}</span>{children}</label>
}

function SecureAiHelp() {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  return (
    <div className="panel" style={{ borderColor: 'rgba(95,211,163,.3)' }}>
      <div className="row between" style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <div className="row" style={{ gap: 8 }}><ShieldCheck size={16} color="var(--ok)" /><div className="h3">Безопасный режим: ключ ИИ на сервере</div></div><span className="mute2" style={{ fontSize: 12 }}>{open ? 'свернуть' : 'как настроить'}</span>
      </div>
      {open && <div style={{ fontSize: 13, marginTop: 12, lineHeight: 1.6 }}>
        <div className="mute">Ключ хранится в секретах твоего Supabase и никогда не попадает на телефон или ПК. Вызвать ИИ может только тот, кто вошёл в твой аккаунт синхронизации; есть лимит 30 запросов в минуту. Нужна настроенная облачная синхронизация (Настройки → Устройства).</div>
        <ol style={{ paddingLeft: 18, marginTop: 10 }}>
          <li>Supabase → <b>Edge Functions</b> → <b>Deploy a new function</b> → <b>Via Editor</b>.</li>
          <li>Имя функции: <span className="mono gold">ai</span>. Вставь код (кнопка ниже) вместо примера → <b>Deploy</b>.</li>
          <li>Edge Functions → <b>Secrets</b> → добавь <span className="mono">ANTHROPIC_API_KEY</span> (ключ с console.anthropic.com). Для других моделей — <span className="mono">OPENAI_API_KEY</span> и <span className="mono">OPENAI_BASE_URL</span>.</li>
          <li>Здесь нажми «Claude через свой сервер (безопасно)» → «Проверить».</li>
        </ol>
        <button className="btn sm" style={{ marginTop: 8 }} onClick={async () => { const { AI_FUNCTION_SRC } = await import('../ai-function'); navigator.clipboard.writeText(AI_FUNCTION_SRC); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? '✓ Скопировано' : 'Скопировать код функции'}</button>
      </div>}
    </div>
  )
}

function AiSettings() {
  const s = useStore()
  const ai = s.settings.ai || { providers: [] }
  const [test, setTest] = useState<Record<string, string>>({})
  const save = (p: Partial<typeof ai>) => s.setSettings({ ai: { ...ai, ...p } })
  const upd = (id: string, patch: Partial<AiProvider>) => save({ providers: ai.providers.map(p => (p.id === id ? { ...p, ...patch } : p)) })
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="panel gothic">
        <div className="h2 row" style={{ fontSize: 13, gap: 7 }}><Bot size={15} />Подключённые ИИ</div>
        <div className="mute" style={{ fontSize: 13, marginTop: 8 }}>Подключи Claude для полноценной работы или более простые модели — для учёта и коротких советов. Можно назначить разные модели разным разделам. Бесплатный вариант — локальная Ollama на своём ПК.</div>
        <div className="row wrap" style={{ gap: 6, marginTop: 12 }}>
          {PRESET_PROVIDERS.map(p => <button key={p.name} className="btn sm" onClick={() => { const id = uid(); save({ providers: [...ai.providers, { ...p, id }], defaultId: ai.defaultId || id }) }}><Plus size={12} />{p.name}</button>)}
        </div>
        <div className="row mute2" style={{ gap: 6, fontSize: 12, marginTop: 12 }}><ShieldCheck size={13} color="var(--ok)" />Ключи API хранятся только на этом устройстве: не синхронизируются, не попадают в бэкапы и в репозиторий.</div>
      </div>
      <SecureAiHelp />
      {ai.providers.map(p => (
        <div key={p.id} className="panel">
          <div className="row between"><input className="h3" style={{ background: 'none', border: 0, outline: 'none', fontSize: 16 }} value={p.name} onChange={e => upd(p.id, { name: e.target.value })} />
            <div className="row">{ai.defaultId === p.id ? <span className="tag" style={{ color: 'var(--gold)' }}>по умолчанию</span> : <button className="btn ghost sm" onClick={() => save({ defaultId: p.id })}>Сделать основным</button>}
              <button className="btn ghost icon sm" onClick={() => { setKey(p.id, ''); save({ providers: ai.providers.filter(x => x.id !== p.id), defaultId: ai.defaultId === p.id ? ai.providers.find(x => x.id !== p.id)?.id : ai.defaultId }) }}><X size={13} /></button></div></div>
          <div className="grid g3" style={{ marginTop: 10 }}>
            <F label="Тип"><select className="select" value={p.kind} onChange={e => upd(p.id, { kind: e.target.value as any })}><option value="cloud">Через свой сервер (ключ на сервере)</option><option value="anthropic">Anthropic (Claude), ключ здесь</option><option value="openai">OpenAI-совместимый, ключ здесь</option></select></F>
            {p.kind === 'cloud' ? <F label="ИИ на сервере"><select className="select" value={p.upstream || 'anthropic'} onChange={e => upd(p.id, { upstream: e.target.value as any })}><option value="anthropic">Claude (ANTHROPIC_API_KEY)</option><option value="openai">OpenAI-совместимый (OPENAI_API_KEY)</option></select></F>
              : <F label="Адрес API"><input className="input mono" style={{ fontSize: 12 }} value={p.baseUrl} onChange={e => upd(p.id, { baseUrl: e.target.value })} /></F>}
            <F label="Модель"><input className="input mono" style={{ fontSize: 12 }} value={p.model} onChange={e => upd(p.id, { model: e.target.value })} /></F>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            {p.kind === 'cloud' ? <div className="grow mute" style={{ fontSize: 12.5 }}><ShieldCheck size={13} color="var(--ok)" style={{ verticalAlign: -2, marginRight: 5 }} />Ключа в приложении нет — запрос идёт через твой Supabase, только после входа в аккаунт.</div> : <>
            <KeyRound size={15} className="mute" />
            <input type="password" className="input mono" placeholder={p.baseUrl.includes('localhost') ? 'не нужен для локальной модели' : 'ключ API'} defaultValue={getKey(p.id)} onBlur={e => setKey(p.id, e.target.value.trim())} /></>}
            <button className="btn" onClick={async () => { setTest({ ...test, [p.id]: '…' }); try { const r = await chat(p, 'Ответь одним словом.', [{ role: 'user', content: 'Скажи «работает»' }]); setTest({ ...test, [p.id]: '✓ ' + r.slice(0, 40) }) } catch (e: any) { setTest({ ...test, [p.id]: '✗ ' + e.message }) } }}>Проверить</button>
          </div>
          {test[p.id] && <div style={{ fontSize: 12.5, marginTop: 6, color: test[p.id].startsWith('✓') ? 'var(--ok)' : test[p.id].startsWith('✗') ? 'var(--bad)' : undefined }}>{test[p.id]}</div>}
        </div>
      ))}
      {ai.providers.length > 1 && (
        <div className="panel">
          <div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Какой ИИ в каком разделе</div>
          <div className="grid g2">{SECTIONS.map(([k, l]) => <F key={k} label={l}><select className="select" value={ai.perSection?.[k] || ''} onChange={e => save({ perSection: { ...ai.perSection, [k]: e.target.value || undefined } })}><option value="">по умолчанию</option>{ai.providers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></F>)}</div>
        </div>
      )}
      {!ai.providers.length && <div className="panel mute" style={{ fontSize: 13 }}>Ключ Claude: <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" className="gold">console.anthropic.com <ExternalLink size={11} /></a> · Ollama: <a href="https://ollama.com" target="_blank" rel="noreferrer" className="gold">ollama.com <ExternalLink size={11} /></a></div>}
    </div>
  )
}

export default function ProfilePage() {
  const s = useStore()
  const p: Profile = { ...EMPTY, ...(s.settings.profile || {}) }
  const set = (x: Partial<Profile>) => s.setSettings({ profile: { ...p, ...x } })
  const [tab, setTab] = useState<string>(s.params.tab || 'me')
  const age = p.birthDate ? Math.floor((Date.now() - +new Date(p.birthDate)) / 3.15576e10) : undefined
  const w = s.body.slice().sort((a, b) => b.date.localeCompare(a.date)).find(b => b.weight)?.weight
  const kcal = dailyKcal(p.sex, w, p.heightCm, age, p.activityLevel, p.fitnessGoal)

  return (
    <>
      <div className="page-head">
        <div className="row" style={{ gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--gold)', display: 'grid', placeItems: 'center', background: 'var(--panel2)' }}>{p.avatar ? <Thumb id={p.avatar} style={{ width: 64, height: 64, objectFit: 'cover' }} /> : <User size={28} className="gold" />}</div>
          <div><div className="eyebrow">Профиль</div><div className="h1" style={{ marginTop: 4 }}>{p.name || s.settings.userName}</div></div>
          <ImagePick small value={p.avatar} onChange={id => set({ avatar: id })}>Фото</ImagePick>
        </div>
        <Seg value={tab} onChange={setTab} options={[['me', 'Обо мне'], ['social', 'Соцсети'], ['custom', 'Своё'], ['ai', 'ИИ'], ['chat', 'Разговор']]} />
      </div>

      {tab === 'me' && (
        <div className="grid g2">
          <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Основное</div>
            <div className="grid g2">
              <F label="Имя"><input className="input" value={p.name || ''} onChange={e => set({ name: e.target.value })} /></F>
              <F label="Дата рождения"><input type="date" className="input" value={p.birthDate || ''} onChange={e => set({ birthDate: e.target.value })} /></F>
              <F label="Пол"><Seg value={p.sex || ('' as any)} onChange={v => set({ sex: v as any })} options={[['m', 'Мужской'], ['f', 'Женский']]} /></F>
              <F label="Рост, см"><input type="number" className="input" value={p.heightCm || ''} onChange={e => set({ heightCm: +e.target.value || undefined })} /></F>
              <F label="Город"><input className="input" value={p.city || ''} onChange={e => set({ city: e.target.value })} /></F>
              <F label="Чем занимаюсь"><input className="input" value={p.occupation || ''} placeholder="студент, разработчик игр" onChange={e => set({ occupation: e.target.value })} /></F>
              <F label="О себе" wide><textarea className="textarea" rows={3} value={p.bio || ''} onChange={e => set({ bio: e.target.value })} /></F>
              <F label="Главные цели" wide><textarea className="textarea" rows={3} value={p.goals || ''} placeholder="Выпустить игру, 1000 подписчиков, вернуть тренировки…" onChange={e => set({ goals: e.target.value })} /></F>
            </div>
          </div>
          <div className="col" style={{ gap: 16 }}>
            <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Режим и энергия</div>
              <div className="grid g2">
                <F label="Хронотип"><Seg value={p.chronotype || ('' as any)} onChange={v => set({ chronotype: v as any })} options={[['lark', 'Жаворонок'], ['owl', 'Сова'], ['mixed', 'Смешанный']]} /></F>
                <F label="Активность"><Seg value={p.activityLevel || ('' as any)} onChange={v => set({ activityLevel: v as any })} options={[['low', 'Низкая'], ['mid', 'Средняя'], ['high', 'Высокая']]} /></F>
                <F label="Хочу вставать в"><input type="time" className="input" value={p.wakeTarget || ''} onChange={e => set({ wakeTarget: e.target.value })} /></F>
                <F label="Хочу ложиться в"><input type="time" className="input" value={p.sleepTarget || ''} onChange={e => set({ sleepTarget: e.target.value })} /></F>
              </div>
            </div>
            <div className="panel"><div className="h2" style={{ fontSize: 13, marginBottom: 12 }}>Тело и питание</div>
              <div className="grid g2">
                <F label="Цель" wide><Seg value={p.fitnessGoal || ('' as any)} onChange={v => set({ fitnessGoal: v as any })} options={[['lose', 'Похудеть'], ['keep', 'Держать форму'], ['gain', 'Набрать массу'], ['strength', 'Сила'], ['endurance', 'Выносливость']]} /></F>
                <F label="Как питаюсь"><input className="input" value={p.diet || ''} placeholder="обычно, без свинины, мало овощей…" onChange={e => set({ diet: e.target.value })} /></F>
                <F label="Ограничения / травмы"><input className="input" value={p.restrictions || ''} placeholder="колено, спина…" onChange={e => set({ restrictions: e.target.value })} /></F>
              </div>
              <div className="mute" style={{ fontSize: 13, marginTop: 12 }}>{kcal ? <>Ориентир по калориям: <b className="gold">{kcal} ккал/день</b> (формула Миффлина — Сан Жеора, не медицинская рекомендация)</> : 'Укажи рост, дату рождения и вес в разделе «Тело», чтобы увидеть ориентир по калориям.'}</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'social' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="mute" style={{ fontSize: 13 }}>ИИ видит эти ссылки и цифры в контексте и учитывает их в советах по продвижению. Открывать страницы сам он не может — обновляй число подписчиков вручную.</div>
          {p.socials.map(x => (
            <div key={x.id} className="panel row wrap" style={{ gap: 10 }}>
              <select className="select" style={{ width: 150 }} value={x.platform} onChange={e => set({ socials: p.socials.map(y => y.id === x.id ? { ...y, platform: e.target.value } : y) })}>{PLATFORMS.map(pl => <option key={pl}>{pl}</option>)}</select>
              <input className="input" style={{ flex: '2 1 220px' }} placeholder="ссылка" value={x.url} onChange={e => set({ socials: p.socials.map(y => y.id === x.id ? { ...y, url: e.target.value } : y) })} />
              <input type="number" className="input" style={{ width: 140 }} placeholder="подписчики" value={x.followers ?? ''} onChange={e => set({ socials: p.socials.map(y => y.id === x.id ? { ...y, followers: +e.target.value || undefined } : y) })} />
              <input className="input" style={{ flex: '1 1 160px' }} placeholder="заметка" value={x.note || ''} onChange={e => set({ socials: p.socials.map(y => y.id === x.id ? { ...y, note: e.target.value } : y) })} />
              {x.url && <a className="btn icon" href={x.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /></a>}
              <button className="btn ghost icon" onClick={() => set({ socials: p.socials.filter(y => y.id !== x.id) })}><X size={14} /></button>
            </div>
          ))}
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => set({ socials: [...p.socials, { id: uid(), platform: 'YouTube', url: '' }] })}><Plus size={14} />Соцсеть</button>
        </div>
      )}

      {tab === 'custom' && (
        <div className="col" style={{ gap: 10 }}>
          <div className="mute" style={{ fontSize: 13 }}>Любые данные о себе, которые полезно знать помощнику: любимые жанры, расписание работы, языки, бюджет…</div>
          {p.custom.map(x => (
            <div key={x.id} className="row">
              <input className="input" style={{ width: 220 }} value={x.label} placeholder="поле" onChange={e => set({ custom: p.custom.map(y => y.id === x.id ? { ...y, label: e.target.value } : y) })} />
              <input className="input" value={x.value} placeholder="значение" onChange={e => set({ custom: p.custom.map(y => y.id === x.id ? { ...y, value: e.target.value } : y) })} />
              <button className="btn ghost icon" onClick={() => set({ custom: p.custom.filter(y => y.id !== x.id) })}><X size={14} /></button>
            </div>
          ))}
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => set({ custom: [...p.custom, { id: uid(), label: '', value: '' }] })}><Plus size={14} />Поле</button>
          {!p.custom.length && <Empty icon="Feather" title="Пока пусто" />}
        </div>
      )}

      {tab === 'ai' && <AiSettings />}
      {tab === 'chat' && <AiChat section="general" />}
    </>
  )
}
