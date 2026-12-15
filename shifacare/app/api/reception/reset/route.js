import { requireUser, json } from '@/lib/api';
import { tx } from '@/lib/db';
import { resetDemo } from '@/lib/seed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const { error } = await requireUser(['RECEPTION']);
  if (error) return error;
  await tx((c) => resetDemo(c));
  return json({ ok: true });
}
