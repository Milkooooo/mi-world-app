// 和 Supabase 打交道的唯一出口：登录、续期、读写表、调存储过程、存储桶。
import { KEY, SB } from './config';
import { saveSession, type Session } from './session';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

let current: Session | null = null;
let onChange: (s: Session | null) => void = () => {};
let refreshing: Promise<void> | null = null;

export function bindSession(s: Session | null, listener?: (s: Session | null) => void) {
  current = s;
  if (listener) onChange = listener;
}
export const sessionNow = () => current;

function readable(text: string, status: number): string {
  try {
    const j = JSON.parse(text);
    const msg = j.msg || j.error_description || j.message || j.error || text;
    if (/invalid login credentials/i.test(msg)) return '邮箱或密码不对';
    if (/email not confirmed/i.test(msg)) return '这个邮箱还没完成验证';
    return String(msg);
  } catch {
    return text || '云端返回错误 ' + status;
  }
}

async function authCall(path: string, body: unknown): Promise<Session> {
  const r = await fetch(SB + '/auth/v1/' + path, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new ApiError(readable(t, r.status), r.status);
  const j = JSON.parse(t);
  return { access_token: j.access_token, refresh_token: j.refresh_token, user: j.user };
}

export async function signIn(email: string, password: string): Promise<Session> {
  const s = await authCall('token?grant_type=password', { email, password });
  accept(s);
  return s;
}

function accept(s: Session) {
  current = s;
  saveSession(s);
  onChange(s);
}

export async function refreshSession(): Promise<void> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const s = current;
    if (!s?.refresh_token) throw new ApiError('没有可续期的登录状态', 401);
    const next = await authCall('token?grant_type=refresh_token', { refresh_token: s.refresh_token });
    if (current?.user.id !== s.user.id) throw new ApiError('账号状态已改变', 401);
    accept(next);
  })();
  try {
    await refreshing;
  } finally {
    refreshing = null;
  }
}

async function authed(url: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const s = current;
  if (!s) throw new ApiError('还没有登录', 401);
  const r = await fetch(url, {
    ...init,
    headers: { apikey: KEY, Authorization: 'Bearer ' + s.access_token, ...(init.headers || {}) },
  });
  if (r.status === 401 && retry) {
    await refreshSession();
    return authed(url, init, false);
  }
  return r;
}

/** PostgREST：path 形如 "projects?select=*&order=id.asc" */
export async function rest<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await authed(SB + '/rest/v1/' + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) },
  });
  const t = await r.text();
  if (!r.ok) throw new ApiError(readable(t, r.status), r.status);
  return (t ? JSON.parse(t) : null) as T;
}

export const rpc = <T = unknown>(name: string, args: Record<string, unknown> = {}) =>
  rest<T>('rpc/' + name, { method: 'POST', body: JSON.stringify(args) });

/** 更新当前账号的资料（比如称呼）。 */
export async function updateUserMeta(data: Record<string, unknown>) {
  const r = await authed(SB + '/auth/v1/user', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) });
  const t = await r.text();
  if (!r.ok) throw new ApiError(readable(t, r.status), r.status);
  const user = JSON.parse(t);
  if (current) accept({ ...current, user });
}

/** 私有存储桶里文件的临时地址（默认 1 小时有效），同一个文件 50 分钟内复用 */
const signed = new Map<string, { url: string; until: number }>();
export async function signedUrl(bucket: string, path: string, expiresIn = 3600): Promise<string> {
  const key = bucket + '/' + path;
  const hit = signed.get(key);
  if (hit && hit.until > Date.now()) return hit.url;
  const enc = path.split('/').map(encodeURIComponent).join('/');
  const r = await authed(`${SB}/storage/v1/object/sign/${bucket}/${enc}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn }) });
  const t = await r.text();
  if (!r.ok) throw new ApiError(readable(t, r.status), r.status);
  const j = JSON.parse(t);
  const rel = String(j.signedURL || j.signedUrl || '');
  if (!rel) throw new ApiError('没拿到图片地址', r.status);
  const url = /^https?:/.test(rel) ? rel : SB + '/storage/v1' + (rel.startsWith('/') ? rel : '/' + rel);
  signed.set(key, { url, until: Date.now() + Math.min(expiresIn, 3000) * 1000 });
  return url;
}
