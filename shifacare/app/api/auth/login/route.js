import { query, ensureDb } from '@/lib/db';
import { verifyPassword } from '@/lib/password';
import { setSession } from '@/lib/auth';
import { json } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    await ensureDb();
    const { email, password } = await req.json().catch(() => ({}));
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [String(email || '').trim().toLowerCase()]);
    const u = rows[0];
    if (!u || !verifyPassword(String(password || ''), u.password_hash)) {
      return json({ error: 'Incorrect email or password.' }, 401);
    }
    setSession(u.id);
    return json({ user: { id: u.id, name: u.name, email: u.email, role: u.role, doctorId: u.doctor_id } });
  } catch (e) {
    console.error(e);
    return json({ error: `Database error: ${e.message}` }, 500);
  }
}
