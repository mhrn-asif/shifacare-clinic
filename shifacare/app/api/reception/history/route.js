import { requireUser, json } from '@/lib/api';
import { listChangeLog } from '@/lib/appointments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { error } = await requireUser(['RECEPTION']);
  if (error) return error;
  return json({ history: await listChangeLog() });
}
