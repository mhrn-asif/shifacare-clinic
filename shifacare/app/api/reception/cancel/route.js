import { requireUser, json } from '@/lib/api';
import { receptionCancel } from '@/lib/appointments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const { user, error } = await requireUser(['RECEPTION']);
  if (error) return error;
  const { appointmentId } = await req.json().catch(() => ({}));
  const r = await receptionCancel(user, Number(appointmentId));
  return json(r, r.ok ? 200 : 400);
}
