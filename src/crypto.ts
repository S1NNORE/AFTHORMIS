// Шифрование бэкапов, файлов синхронизации и PIN-замок. Только WebCrypto — работает везде (Windows, Android, iOS, браузер).
const enc = new TextEncoder()
const MAGIC = enc.encode('AFTH1')

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>
export const randomB64 = (n = 16) => b64(crypto.getRandomValues(new Uint8Array(n)))

async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 210_000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function encryptBlob(data: Blob, pass: string): Promise<Blob> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pass, salt), await data.arrayBuffer())
  return new Blob([MAGIC, salt, iv, new Uint8Array(ct)], { type: 'application/octet-stream' })
}

export async function isEncrypted(data: Blob) {
  const head = new Uint8Array(await data.slice(0, 5).arrayBuffer())
  return head.every((b, i) => b === MAGIC[i])
}

export async function decryptBlob(data: Blob, pass: string): Promise<Blob> {
  const buf = new Uint8Array(await data.arrayBuffer()) as Uint8Array<ArrayBuffer>
  const salt = buf.slice(5, 21), iv = buf.slice(21, 33), ct = buf.slice(33)
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(pass, salt), ct)
    return new Blob([pt])
  } catch { throw new Error('Неверный пароль или файл повреждён') }
}

export async function hashPin(pin: string, saltB64: string) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(saltB64), iterations: 150_000, hash: 'SHA-256' }, base, 256)
  return b64(new Uint8Array(bits))
}

/** ID аккаунта из ключа синхронизации — одинаковый на всех устройствах с этим ключом */
export async function accountIdFromKey(k: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('afthormis-account:' + k)))
  return Array.from(h.slice(0, 6), b => b.toString(16).padStart(2, '0')).join('').toUpperCase().replace(/(.{4})/g, '$1-').slice(0, 14)
}
