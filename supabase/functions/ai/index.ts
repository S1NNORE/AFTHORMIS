// AFTHORMIS — защищённый посредник для ИИ (Supabase Edge Function «ai»).
// Ключ ИИ хранится в секретах Supabase и НИКОГДА не попадает в приложение.
// Вызвать функцию может только вошедший пользователь твоего проекта (проверка JWT включена по умолчанию).
//
// Установка: Supabase → Edge Functions → Deploy a new function → Via Editor → имя «ai» → вставить этот код → Deploy.
// Затем Edge Functions → Secrets: ANTHROPIC_API_KEY (и/или OPENAI_API_KEY, OPENAI_BASE_URL).

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'content-type': 'application/json' } })

// простое ограничение частоты: не больше 30 запросов в минуту на пользователя
const hits = new Map<string, number[]>()

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const auth = req.headers.get('authorization') || ''
  const sub = (() => { try { return JSON.parse(atob(auth.split('.')[1])).sub as string } catch { return '' } })()
  if (!sub) return json({ error: 'Нужно войти в аккаунт' }, 401)
  const now = Date.now(), list = (hits.get(sub) || []).filter(t => now - t < 60_000)
  if (list.length >= 30) return json({ error: 'Слишком много запросов, подожди минуту' }, 429)
  hits.set(sub, [...list, now])

  const { upstream = 'anthropic', model, system = '', messages = [] } = await req.json()
  if (!Array.isArray(messages) || JSON.stringify(messages).length > 400_000) return json({ error: 'Слишком большой запрос' }, 413)

  if (upstream === 'anthropic') {
    const key = Deno.env.get('ANTHROPIC_API_KEY'); if (!key) return json({ error: 'На сервере не задан ANTHROPIC_API_KEY' }, 500)
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: model || 'claude-sonnet-5-5', max_tokens: 4096, system, messages }) })
    const j = await r.json()
    if (!r.ok) return json({ error: j?.error?.message || `Ошибка ${r.status}` }, r.status)
    return json({ text: (j.content || []).map((c: { text?: string }) => c.text || '').join('') })
  }
  const key = Deno.env.get('OPENAI_API_KEY'); if (!key) return json({ error: 'На сервере не задан OPENAI_API_KEY' }, 500)
  const base = (Deno.env.get('OPENAI_BASE_URL') || 'https://api.openai.com/v1').replace(/\/$/, '')
  const r = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ model: model || 'gpt-4o-mini', messages: [{ role: 'system', content: system }, ...messages] }) })
  const j = await r.json()
  if (!r.ok) return json({ error: j?.error?.message || `Ошибка ${r.status}` }, r.status)
  return json({ text: j.choices?.[0]?.message?.content || '' })
})
