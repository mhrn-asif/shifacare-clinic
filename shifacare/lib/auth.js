import crypto from 'crypto';
import { cookies } from 'next/headers';
import { ensureDb, query } from './db';

const COOKIE = 'shifa_session';
const TTL = 60 * 60 * 12; // 12h

const secret = () => process.env.SESSION_SECRET || 'dev-only-insecure-secret-change-me';
const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('base64url');

export function setSession(userId) {
  const body = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + TTL * 1000 })).toString('base64url');
  cookies().set(COOKIE, `${body}.${sign(body)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TTL,
  });
}
export const clearSession = () => cookies().delete(COOKIE);

/** The ONLY source of identity: the signed server cookie. Never a name typed in chat. */
export async function getUser() {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let data;
  try { data = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
  if (!data.uid || data.exp < Date.now()) return null;
  await ensureDb();
  const { rows } = await query('SELECT id, email, name, role, doctor_id FROM users WHERE id = $1', [data.uid]);
  const u = rows[0];
  return u ? { id: u.id, email: u.email, name: u.name, role: u.role, doctorId: u.doctor_id } : null;
}
