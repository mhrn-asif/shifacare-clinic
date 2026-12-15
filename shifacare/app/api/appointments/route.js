import { requireUser, json } from '@/lib/api';
import { listAppointments } from '@/lib/appointments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Role-scoped: patients only ever receive their own rows; doctors their own schedule; reception everything.
export async function GET(req) {
  const { user, error } = await requireUser();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const filters = { status: sp.get('status') || undefined, date: sp.get('date') || undefined, doctorId: sp.get('doctor') || undefined };
  let rows;
  if (user.role === 'PATIENT') rows = await listAppointments({ patientId: user.id, status: filters.status });
  else if (user.role === 'DOCTOR') rows = await listAppointments({ ...filters, doctorId: user.doctorId });
  else rows = await listAppointments(filters);
  return json({ appointments: rows });
}
