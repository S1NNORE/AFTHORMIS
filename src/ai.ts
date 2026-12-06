import { useStore, pickData } from './store'
import type { AiProvider, AiSection, AppData } from './types'
import { isTauri } from './bridge'
import { buildContext, CLAUDE_MD } from './assistant'
import { dayKey, fmtHours } from './util'
import { projectMs } from './derived'
import { BASE_EXERCISES, EQUIPMENT, e1rm } from './fitness-data'
import * as insights from './insights'

/* =====================================================================
   Подключение ИИ. Ключи API хранятся ТОЛЬКО на этом устройстве
   (localStorage), не попадают в бэкапы, синхронизацию и репозиторий.
   Поддерживаются: Claude (Anthropic) и любой OpenAI-совместимый сервис —
   OpenAI, OpenRouter, DeepSeek, Groq, Gemini (OpenAI-режим), локальная Ollama / LM Studio.
   ===================================================================== */

export const PRESET_PROVIDERS: Omit<AiProvider, 'id'>[] = [
  { name: 'Claude через свой сервер (безопасно)', kind: 'cloud', upstream: 'anthropic', baseUrl: '', model: 'claude-sonnet-5-5' },
  { name: 'Claude (Anthropic)', kind: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-5-5' },
  { name: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { name: 'OpenRouter', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: 'meta-llama/llama-3.3-70b-instruct' },
  { name: 'DeepSeek', kind: 'openai', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { name: 'Groq', kind: 'openai', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.1-8b-instant' },
  { name: 'Gemini', kind: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
  { name: 'Ollama (локально, бесплатно)', kind: 'openai', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' },
]

const KEY = (id: string) => `afthormis-ai-key-${id}`
export const getKey = (id: string) => localStorage.getItem(KEY(id)) || ''
export const setKey = (id: string, k: string) => (k ? localStorage.setItem(KEY(id), k) : localStorage.removeItem(KEY(id)))

/** fetch без CORS-ограничений в десктоп/мобильной версии */
export async function httpFetch(url: string, init: RequestInit): Promise<Response> {
  if (isTauri()) { const { fetch } = await import('@tauri-apps/plugin-http'); return fetch(url, init as any) }
  return fetch(url, init)
}

export function providerFor(section: AiSection): AiProvider | undefined {
  const ai = useStore.getState().settings.ai
  if (!ai?.providers.length) return undefined
  const id = ai.perSection?.[section] || ai.defaultId
  return ai.providers.find(p => p.id === id) || ai.providers[0]
}

export async function chat(p: AiProvider, system: string, messages: { role: 'user' | 'assistant'; content: string }[]): Promise<string> {
  if (p.kind === 'cloud') {
    // ключ ИИ живёт на сервере (Supabase Edge Function «ai»), в приложении его нет
    const { cloudAuth } = await import('./cloud')
    const a = await cloudAuth()
    if (!a) throw new Error('Войди в облачную синхронизацию (Настройки) — серверный ИИ работает через тот же аккаунт')
    const r = await httpFetch(`${a.url}/functions/v1/ai`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${a.token}`, apikey: a.anon }, body: JSON.stringify({ upstream: p.upstream || 'anthropic', model: p.model, system, messages }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || (r.status === 404 ? 'Функция «ai» не установлена на сервере — см. инструкцию в Профиль → ИИ' : `Ошибка ${r.status}`))
    return j.text || ''
  }
  const key = getKey(p.id)
  const base = p.baseUrl.replace(/\/$/, '')
  if (p.kind === 'anthropic') {
    if (!key) throw new Error('Нет ключа API — добавь его в Профиль → ИИ')
    const r = await httpFetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: p.model, max_tokens: 4096, system, messages }),
    })
    const j = await r.json()
    if (!r.ok) throw new Error(j?.error?.message || `Ошибка ${r.status}`)
    return (j.content || []).map((c: any) => c.text || '').join('')
  }
  const r = await httpFetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ model: p.model, messages: [{ role: 'system', content: system }, ...messages], temperature: 0.6 }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(j?.error?.message || `Ошибка ${r.status}`)
  return j.choices?.[0]?.message?.content || ''
}

/* ---------------- Контекст для каждого раздела ---------------- */
const age = (b?: string) => (b ? Math.floor((Date.now() - +new Date(b)) / 3.15576e10) : undefined)

export function profileText(d: AppData) {
  const p = d.settings.profile
  if (!p) return 'Профиль не заполнен.'
  const lastW = d.body.slice().sort((a, b) => b.date.localeCompare(a.date)).find(b => b.weight)?.weight
  const L = [
    `Имя: ${p.name || d.settings.userName}`, p.birthDate && `Возраст: ${age(p.birthDate)}`, p.sex && `Пол: ${p.sex === 'm' ? 'мужской' : 'женский'}`,
    p.heightCm && `Рост: ${p.heightCm} см`, lastW && `Вес: ${lastW} кг`, p.city && `Город: ${p.city}`, p.occupation && `Занятие: ${p.occupation}`,
    p.chronotype && `Хронотип: ${{ lark: 'жаворонок', owl: 'сова', mixed: 'смешанный' }[p.chronotype]}`, p.wakeTarget && `Цель подъёма: ${p.wakeTarget}`, p.sleepTarget && `Цель отбоя: ${p.sleepTarget}`,
    p.activityLevel && `Активность: ${p.activityLevel}`, p.fitnessGoal && `Цель по телу: ${p.fitnessGoal}`, p.diet && `Питание: ${p.diet}`, p.restrictions && `Ограничения: ${p.restrictions}`,
    p.goals && `Цели: ${p.goals}`, p.bio && `О себе: ${p.bio}`,
    ...p.socials.map(s => `Соцсеть ${s.platform}: ${s.url}${s.followers ? ` (${s.followers} подписчиков)` : ''}${s.note ? ` — ${s.note}` : ''}`),
    ...p.custom.map(c => `${c.label}: ${c.value}`),
  ]
  return L.filter(Boolean).join('\n')
}

function bodyContext(d: AppData) {
  const f = d.settings.fitness
  const ex = [...BASE_EXERCISES, ...d.exercises]
  const L = ['## Физическая активность']
  if (f) L.push(`Цель: ${f.workoutsPerWeek} тренировок / ${f.weeklyMinutes} мин в неделю. Место по умолчанию: ${f.defaultPlace}. Домашний инвентарь: ${f.inventory.map(i => EQUIPMENT.find(e => e.id === i)?.name).filter(Boolean).join(', ') || 'нет'}. Цели питания: ${f.kcalGoal || '?'} ккал, белок ${f.proteinGoal || '?'} г, вода ${f.waterGoal} мл.`)
  const ws = d.workouts.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12)
  if (ws.length) { L.push('### Последние тренировки'); for (const w of ws) L.push(`- ${w.date} ${w.type} (${w.place}, ${w.minutes} мин, самочувствие ${w.feel || '?'}/5): ` + w.exercises.map(e => `${e.name} ${e.sets.map(s => s.weight ? `${s.weight}×${s.reps}` : s.reps ? `${s.reps}` : s.sec ? `${s.sec}с` : s.km ? `${s.km}км` : '').join(',')}`).join('; ')) }
  if (d.prs.length) { L.push('### Рекорды'); for (const r of d.prs.slice(0, 15)) L.push(`- ${r.date} ${r.name}: ${r.value} ${r.unit}${r.prev ? ` (было ${r.prev})` : ''}`) }
  const b = d.body.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
  if (b.length) { L.push('### Замеры тела'); for (const x of b) L.push(`- ${x.date}: ${[x.weight && `вес ${x.weight}`, x.fat && `жир ${x.fat}%`, x.waist && `талия ${x.waist}`, x.chest && `грудь ${x.chest}`, x.arm && `рука ${x.arm}`].filter(Boolean).join(', ')}`) }
  const days = [...new Set(d.meals.map(m => m.date))].sort().slice(-7)
  if (days.length) { L.push('### Питание за последние дни'); for (const k of days) { const ms = d.meals.filter(m => m.date === k); L.push(`- ${k}: ${Math.round(ms.reduce((a, m) => a + m.kcal, 0))} ккал, Б${Math.round(ms.reduce((a, m) => a + m.p, 0))} Ж${Math.round(ms.reduce((a, m) => a + m.f, 0))} У${Math.round(ms.reduce((a, m) => a + m.c, 0))}; вода ${d.water.filter(w => w.date === k).reduce((a, w) => a + w.ml, 0)} мл`) } }
  const prog = d.programs.find(p => p.active)
  if (prog) L.push(`### Активная программа: ${prog.name} (${prog.goal})\n` + prog.days.map(dd => `- ${dd.title}: ${dd.exercises.map(e => `${e.name} ${e.sets}×${e.reps}`).join(', ')}`).join('\n'))
  L.push('### Доступные упражнения (id — название — место)\n' + ex.map(e => `${e.id} — ${e.name} — ${e.places.join('/')}`).join('\n'))
  return L.join('\n')
}

function mindContext(d: AppData) {
  const J = d.journal.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 21)
  const L = ['## Ментальное состояние (последние записи)']
  for (const j of J) L.push(`- ${j.date}: настроение ${j.mood}${j.wakeMood != null ? `, утром ${j.wakeMood}` : ''}${j.sleepHours ? `, сон ${j.sleepHours}ч` : ''}${j.workDesire != null ? `, желание работать ${j.workDesire}` : ''}${j.energy != null ? `, энергия ${j.energy}` : ''}. ${j.wordOfDay ? `Слово дня: ${j.wordOfDay}. ` : ''}${[j.summary, j.done, j.problems].filter(Boolean).join(' | ').replace(/\n/g, ' ').slice(0, 400)}`)
  const w = d.settings.words || {}
  if (Object.keys(w).length) L.push('Слова месяцев и лет: ' + Object.entries(w).map(([k, v]) => `${k} — ${v}`).join(', '))
  return L.join('\n')
}

function sectionContext(d: AppData, s: AiSection) {
  switch (s) {
    case 'body': return bodyContext(d)
    case 'mind': return mindContext(d)
    case 'fun': return '## Досуг\n' + d.titles.map(t => `- ${t.name} (${t.kind}, ${t.status}${t.rating ? `, ${t.rating}/10` : ''}${t.tier ? `, тир ${t.tier}` : ''}${t.vibe ? `, вайб ${t.vibe}` : ''}): ${t.review.slice(0, 200)}`).join('\n')
    case 'refs': return '## Референсы\n' + d.refs.map(r => `- [${r.status}] ${r.title} ${r.url || ''} — ${r.tags.join(', ')} — ${r.takeaways.slice(0, 200)}`).join('\n')
    case 'skills': return '## Навыки\n' + d.skills.map(k => `- ${k.name}: ${fmtHours(d.sessions.filter(x => k.projectIds.includes(x.projectId)).reduce((a, x) => a + x.activeMs, 0))} практики; обучение: ${d.learning.filter(l => l.skillId === k.id).map(l => `${l.title} ${l.progress}%`).join(', ') || '—'}; практика вручную: ${d.practice.filter(p => p.skillId === k.id).reduce((a, p) => a + p.minutes, 0)} мин`).join('\n')
    case 'work': return buildContext(d)
    case 'review': return insights.reviewText(insights.weekReview(d, 0)) + '\n\n' + insights.reviewText(insights.weekReview(d, -1)) + '\n\n' + mindContext(d)
    default: return buildContext(d).slice(0, 12000) + '\n' + mindContext(d).slice(0, 3000) + '\n' + d.projects.map(p => `${p.name}: ${fmtHours(projectMs(d, p.id, 7))} за неделю`).join('\n')
  }
}

const SECTION_ROLE: Record<AiSection, string> = {
  general: 'Ты — личный помощник пользователя в его хабе AFTHORMIS. Помогаешь с делами, расписанием и балансом жизни.',
  work: 'Ты — продюсер и техлид игровых проектов пользователя. Помогаешь планировать, разбивать задачи, держать фокус на релизе.',
  fun: 'Ты — друг-критик: обсуждаешь игры, аниме, фильмы и книги, советуешь, что посмотреть, и помогаешь вытаскивать из них идеи для своих игр.',
  mind: 'Ты — внимательный собеседник, который помогает рефлексировать и замечать паттерны настроения, сна и энергии. Ты не врач и не ставишь диагнозов; при признаках серьёзного неблагополучия мягко советуешь обратиться к специалисту или близким.',
  refs: 'Ты помогаешь собирать и разбирать референсы: что взять из видео и статей для своих проектов.',
  review: 'Ты — коуч по продуктивности. Разбираешь неделю пользователя честно и бережно: что продвинулось, что откладывается и почему, где перегруз, что приносит удовольствие. Даёшь 3–5 конкретных шагов на следующую неделю и предлагаешь, какие цели перенести. Учитываешь, что отдых — тоже прогресс.',
  skills: 'Ты — наставник по развитию навыков: составляешь планы обучения, подбираешь практику и проверяешь прогресс.',
  body: 'Ты — тренер и консультант по питанию. Составляешь программы с учётом места (зал/дом), инвентаря, рекордов, замеров и целей. Даёшь ориентиры по КБЖУ. Ты не врач: при болях, травмах и заболеваниях советуешь обратиться к специалисту.',
}

const OPS_HELP = `
Если пользователь просит что-то создать или записать — в конце ответа дай JSON-блок \`\`\`json {"ops":[...]} \`\`\`. Пользователь применит его кнопкой. Доступные операции (кроме описанных в инструкции ниже):
- {"op":"addProgram","name":"...","goal":"...","place":"gym|home|outside","daysPerWeek":3,"days":[{"title":"День A","exercises":[{"exId":"x-push-up","name":"Отжимания","sets":3,"reps":"10-12","rest":"90с","note":""}]}],"note":"..."}  (exId бери из списка доступных упражнений)
- {"op":"logMeal","name":"Гречка с курицей","amount":350,"per":"g","kcal":420,"p":38,"f":9,"c":45,"meal":"lunch"}
- {"op":"logWorkout","type":"Силовая","place":"gym","minutes":60,"exercises":[{"name":"Приседания со штангой","sets":[{"reps":5,"weight":80}]}],"note":""}
- {"op":"addIssue","title":"...","kind":"bug|improvement|idea","severity":"low|mid|high|blocker","project":"(необяз.)","steps":"..."}  — баг или улучшение «на потом»
- {"op":"addRef","title":"...","url":"...","kind":"video","tags":["анимация"],"takeaways":"..."}
- {"op":"addLearning","skill":"Анимация","title":"Курс ...","type":"course","url":"..."}
- {"op":"setFitnessGoals","kcalGoal":2600,"proteinGoal":150,"waterGoal":2500,"workoutsPerWeek":4,"weeklyMinutes":240}
Не придумывай данные, которых нет в контексте. Отвечай по-русски, коротко и по делу.`

export function systemPrompt(section: AiSection) {
  const d = pickData(useStore.getState())
  return [
    SECTION_ROLE[section],
    `Сегодня ${dayKey()}.`,
    '# Профиль пользователя', profileText(d),
    '# Контекст раздела', sectionContext(d, section).slice(0, 40000),
    '# Как вносить изменения', CLAUDE_MD.split('## Формат файла в inbox')[1]?.slice(0, 4000) || '', OPS_HELP,
  ].join('\n\n')
}

export { e1rm }
