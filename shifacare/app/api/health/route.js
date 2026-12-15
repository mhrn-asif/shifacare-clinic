import { ensureDb, query } from '@/lib/db';
import { json, clinicInfo } from '@/lib/api';
import { aiEnabled } from '@/lib/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Visit /api/health once after deploying: creates tables + seed data and reports status.
export async function GET() {
  try {
    await ensureDb();
    const u = await query('SELECT COUNT(*)::int AS n FROM users');
    const a = await query(`SELECT COUNT(*)::int AS n FROM appointments WHERE status='BOOKED'`);
    return json({ ok: true, database: 'connected', users: u.rows[0].n, bookedAppointments: a.rows[0].n, clinic: clinicInfo(), ai: aiEnabled() ? 'configured' : 'rule-based fallback only' });
  } catch (e) {
    return json({ ok: false, error: e.message }, 500);
  }
}
