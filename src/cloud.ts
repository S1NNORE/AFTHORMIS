import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js'
import { useStore, pickData, COLLECTIONS } from './store'
import { normalize } from './empty'
import { mergeData, getSyncKey } from './sync'
import { encryptBlob, decryptBlob } from './crypto'
import { getBlob, putBlob } from './media'

/* =====================================================================
   Облачная автосинхронизация через Supabase (бесплатный тариф).
   На сервер уходит только шифр: данные шифруются ключом аккаунта
   (AES-256) прямо на устройстве. Сервер видит «шум», а не записи.
   Настройки подключения и сессия входа хранятся только на этом устройстве.
   ===================================================================== */

const CFG = 'afthormis-cloud'
export interface CloudCfg { url: string; anon: string; auto: boolean }
export const getCfg = (): CloudCfg | null => { try { return JSON.parse(localStorage.getItem(CFG) || 'null') } catch { return null } }
export const setCfg = (c: CloudCfg | null) => { if (c) localStorage.setItem(CFG, JSON.stringify(c)); else localStorage.removeItem(CFG); client = null }

export type CloudState = { status: 'off' | 'signed-out' | 'idle' | 'syncing' | 'error' | 'offline'; email?: string; last?: number; error?: string; devices?: string }
let state: CloudState = { status: 'off' }
const subs = new Set<(s: CloudState) => void>()
const emit = (p: Partial<CloudState>) => { state = { ...state, ...p }; subs.forEach(f => f(state)) }
export const cloudState = () => state
export const onCloud = (f: (s: CloudState) => void) => { subs.add(f); return () => { subs.delete(f) } }

let client: SupabaseClient | null = null
async function sb() {
  const c = getCfg()
  if (!c) return null
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js')
    client = createClient(c.url.trim().replace(/\/$/, ''), c.anon.trim(), { auth: { persistSession: true, storageKey: 'afthormis-cloud-auth' } })
  }
  return client
}

const b64 = async (b: Blob) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }
const unb64 = (s: string) => new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))])

export async function signUp(email: string, password: string) {
  const s = await sb(); if (!s) throw new Error('Сначала укажи адрес и ключ проекта')
  const { data, error } = await s.auth.signUp({ email, password })
  if (error) throw new Error(error.message)
  if (!data.session) return 'Аккаунт создан. Подтверди почту по ссылке из письма и нажми «Войти».'
  await start(); return 'Готово, ты вошёл'
}
export async function signIn(email: string, password: string) {
  const s = await sb(); if (!s) throw new Error('Сначала укажи адрес и ключ проекта')
  const { error } = await s.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Неверная почта или пароль' : error.message)
  await start()
}
export async function signOut() {
  const s = await sb(); await s?.auth.signOut(); stop(); emit({ status: 'signed-out', email: undefined })
}

/* ---------------- Синхронизация ---------------- */
let busy = false, again = false, applying = false, version = 0
const LAST = 'afthormis-cloud-last'
const deviceName = () => useStore.getState().settings.deviceName || (/(iPhone|iPad|Android)/.exec(navigator.userAgent)?.[1] ?? 'ПК')

async function packData(key: string) {
  const d = pickData(useStore.getState())
  const clean = { ...d, settings: { ...d.settings, lock: undefined, dataFolder: undefined, sync: undefined } }
  return b64(await encryptBlob(new Blob([JSON.stringify(clean)]), key))
}

export async function syncNow(): Promise<void> {
  if (busy) { again = true; return }
  // без интернета всё работает локально; синхронизируемся, как только сеть вернётся
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { if (state.status !== 'off' && state.status !== 'signed-out') emit({ status: 'offline' }); return }
  const s = await sb(); const key = getSyncKey()
  if (!s) return emit({ status: 'off' })
  if (!key) return emit({ status: 'error', error: 'Нет ключа аккаунта — задай его выше' })
  const { data: u } = await s.auth.getUser()
  if (!u.user) return emit({ status: 'signed-out' })
  busy = true; emit({ status: 'syncing', email: u.user.email, error: undefined })
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      // 1. забираем серверную версию и сливаем с локальной
      const { data: row, error } = await s.from('vault').select('data, version, device, updated_at').eq('user_id', u.user.id).maybeSingle()
      if (error) throw new Error(error.message.includes('does not exist') ? 'Таблица vault не создана — выполни SQL из инструкции' : error.message)
      if (row && row.version !== version) {
        let remote
        try { remote = normalize(JSON.parse(await (await decryptBlob(unb64(row.data), key)).text())) }
        catch { throw new Error('Не удалось расшифровать данные с сервера — на устройствах разные ключи аккаунта') }
        applying = true
        useStore.getState().replaceData(mergeData(pickData(useStore.getState()), remote, +(localStorage.getItem(LAST) || 0)))
        applying = false
        emit({ devices: row.device })
        // если у нас не было ничего нового сверх серверного — отправлять нечего (иначе устройства перекидывались бы версиями бесконечно)
        if (fingerprint() === fingerprint(remote)) {
          version = row.version; lastPushed = fingerprint()
          if (useStore.getState().settings.sync?.withMedia ?? true) await syncMedia(s, u.user.id, key)
          emit({ status: 'idle', last: Date.now() }); localStorage.setItem(LAST, String(Date.now())); break
        }
      }
      // нечего отправлять — всё уже совпадает
      if (row && row.version === version && fingerprint() === lastPushed) { emit({ status: 'idle', last: Date.now() }); break }
      // 2. отправляем объединённое (оптимистичная блокировка по версии)
      const payload = await packData(key)
      if (!row) {
        const { error: e2 } = await s.from('vault').insert({ user_id: u.user.id, data: payload, version: 1, device: deviceName() })
        if (e2) { if (e2.code === '23505') continue; throw new Error(e2.message) }
        version = 1
      } else {
        const { data: upd, error: e3 } = await s.from('vault').update({ data: payload, version: row.version + 1, device: deviceName(), updated_at: new Date().toISOString() })
          .eq('user_id', u.user.id).eq('version', row.version).select('version')
        if (e3) throw new Error(e3.message)
        if (!upd?.length) continue // кто-то успел раньше — повторяем с новой версией
        version = row.version + 1
      }
      lastPushed = fingerprint()
      if (useStore.getState().settings.sync?.withMedia ?? true) await syncMedia(s, u.user.id, key)
      emit({ status: 'idle', last: Date.now() }); localStorage.setItem(LAST, String(Date.now()))
      break
    }
  } catch (e: any) {
    const offline = navigator.onLine === false || /Failed to fetch|NetworkError|Load failed/i.test(e?.message || '')
    emit(offline ? { status: 'offline' } : { status: 'error', error: e.message || String(e) })
  } finally {
    busy = false; applying = false
    if (again) { again = false; setTimeout(syncNow, 500) }
  }
}

/* Фото и видео: в хранилище Supabase, тоже зашифрованные. Качаются только недостающие. */
const UP = 'afthormis-cloud-uploaded'
async function syncMedia(s: SupabaseClient, uid: string, key: string) {
  const done = new Set<string>(JSON.parse(localStorage.getItem(UP) || '[]'))
  const media = useStore.getState().media
  for (const m of media) {
    for (const id of [m.id, m.id + ':thumb']) {
      const local = await getBlob(id)
      const path = `${uid}/${id.replace(':', '_')}`
      if (local && !done.has(id)) {
        const { error } = await s.storage.from('media').upload(path, await encryptBlob(local, key), { upsert: true, contentType: 'application/octet-stream' })
        if (!error) done.add(id)
      } else if (!local) {
        const { data } = await s.storage.from('media').download(path)
        if (data) { try { await putBlob(id, await decryptBlob(data, key)); done.add(id) } catch {} }
      }
    }
  }
  localStorage.setItem(UP, JSON.stringify([...done]))
}

/* ---------------- Автоматика ---------------- */
let channel: RealtimeChannel | null = null
let unsub: (() => void) | null = null
let timer: any, poll: any
let lastPushed = ''
const fingerprint = (src?: any) => { const s = (src || useStore.getState()) as any; return COLLECTIONS.map(k => s[k].length).join('.') + '|' + JSON.stringify(s.stamps).length + '|' + Object.values(s.stamps as Record<string, number>).reduce((a: number, b: number) => Math.max(a, b), 0) + '|' + Object.keys(s.deleted).length }

export async function start() {
  stop()
  const s = await sb(); if (!s) return emit({ status: 'off' })
  const { data } = await s.auth.getSession()
  if (!data.session) return emit({ status: 'signed-out' })
  emit({ status: 'idle', email: data.session.user.email })
  if (getCfg()?.auto === false) { await syncNow(); return }
  // изменения на этом устройстве → отправка через 3 секунды тишины
  unsub = useStore.subscribe(() => {
    if (applying) return
    if (fingerprint() === lastPushed) return
    clearTimeout(timer); timer = setTimeout(syncNow, 3000)
  })
  // изменения на другом устройстве → прилетают сразу
  channel = s.channel('vault-' + data.session.user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'vault', filter: `user_id=eq.${data.session.user.id}` }, (p: any) => { if (p.new?.version !== version) syncNow() })
    .subscribe()
  // страховка: при возвращении в приложение и раз в 2 минуты
  const vis = () => { if (document.visibilityState === 'visible') syncNow() }
  const online = () => syncNow()
  document.addEventListener('visibilitychange', vis)
  window.addEventListener('online', online)
  poll = setInterval(syncNow, 120_000)
  const prevUnsub = unsub
  unsub = () => { prevUnsub?.(); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', online) }
  await syncNow()
}
export function stop() {
  unsub?.(); unsub = null
  clearTimeout(timer); clearInterval(poll)
  if (channel) { channel.unsubscribe(); channel = null }
}

export const SETUP_SQL = `-- AFTHORMIS: облачная синхронизация. Вставь целиком в Supabase → SQL Editor → Run.
create table if not exists public.vault (
  user_id uuid primary key references auth.users on delete cascade,
  data text not null,
  version bigint not null default 1,
  device text,
  updated_at timestamptz not null default now()
);
alter table public.vault enable row level security;
drop policy if exists "vault own select" on public.vault;
drop policy if exists "vault own insert" on public.vault;
drop policy if exists "vault own update" on public.vault;
create policy "vault own select" on public.vault for select using (auth.uid() = user_id);
create policy "vault own insert" on public.vault for insert with check (auth.uid() = user_id);
create policy "vault own update" on public.vault for update using (auth.uid() = user_id);
do $$ begin alter publication supabase_realtime add table public.vault; exception when others then null; end $$;

-- Резервные копии на сервере: каждая версия (зашифрованная) сохраняется, хранятся последние 60.
create table if not exists public.vault_history (
  id bigserial primary key,
  user_id uuid not null references auth.users on delete cascade,
  data text not null,
  version bigint not null,
  device text,
  saved_at timestamptz not null default now()
);
alter table public.vault_history enable row level security;
drop policy if exists "history own select" on public.vault_history;
create policy "history own select" on public.vault_history for select using (auth.uid() = user_id);
create or replace function public.vault_keep_history() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (old.updated_at < now() - interval '30 minutes' or old.version % 20 = 0) then
    insert into public.vault_history (user_id, data, version, device) values (old.user_id, old.data, old.version, old.device);
    delete from public.vault_history where user_id = old.user_id and id not in (select id from public.vault_history where user_id = old.user_id order by id desc limit 60);
  end if;
  return new;
end $$;
drop trigger if exists vault_history_trg on public.vault;
create trigger vault_history_trg before update on public.vault for each row execute function public.vault_keep_history();

-- Проверка разделения данных: войди вторым аккаунтом — select * from vault вернёт только его строку.

insert into storage.buckets (id, name, public) values ('media', 'media', false) on conflict (id) do nothing;
drop policy if exists "media own read" on storage.objects;
drop policy if exists "media own insert" on storage.objects;
drop policy if exists "media own update" on storage.objects;
create policy "media own read" on storage.objects for select using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media own insert" on storage.objects for insert with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media own update" on storage.objects for update using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
`

/* ---------------- Серверные резервные копии ---------------- */
export async function listServerBackups(): Promise<{ id: number; version: number; device?: string; saved_at: string }[]> {
  const s = await sb(); if (!s) return []
  const { data, error } = await s.from('vault_history').select('id, version, device, saved_at').order('id', { ascending: false }).limit(60)
  if (error) throw new Error(error.message.includes('does not exist') ? 'История не настроена — выполни обновлённый SQL-скрипт ещё раз' : error.message)
  return data || []
}
export async function restoreServerBackup(id: number, mode: 'merge' | 'replace') {
  const s = await sb(); const key = getSyncKey(); if (!s || !key) throw new Error('Нет подключения или ключа')
  const { data, error } = await s.from('vault_history').select('data').eq('id', id).single()
  if (error) throw new Error(error.message)
  const remote = normalize(JSON.parse(await (await decryptBlob(unb64(data.data), key)).text()))
  const st = useStore.getState()
  if (mode === 'replace') { const keep = st.settings; st.replaceData({ ...remote, settings: { ...remote.settings, sync: keep.sync, lock: keep.lock, dataFolder: keep.dataFolder } }) }
  else st.replaceData(mergeData(pickData(st), remote))
  syncNow()
}

/** Токен входа — для обращения к ИИ через свой сервер (ключ ИИ хранится на сервере, не в приложении) */
export async function cloudAuth(): Promise<{ url: string; anon: string; token: string } | null> {
  const s = await sb(); const c = getCfg(); if (!s || !c) return null
  const { data } = await s.auth.getSession()
  return data.session ? { url: c.url.trim().replace(/\/$/, ''), anon: c.anon.trim(), token: data.session.access_token } : null
}
