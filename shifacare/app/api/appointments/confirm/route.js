import { requireUser, json } from '@/lib/api';
import { decideProposal } from '@/lib/appointments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The ONLY place (besides a typed "Yes") where an AI-proposed change is committed.
export async function POST(req) {
  const { user, error } = await requireUser(['PATIENT']);
  if (error) return error;
  const { proposalId, decision } = await req.json().catch(() => ({}));
  if (!proposalId) return json({ error: 'proposalId is required' }, 400);
  try {
    const r = await decideProposal(user, String(proposalId), decision === 'decline' ? 'decline' : 'confirm');
    return json(r);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: 'Could not complete that request. Please try again.' }, 500);
  }
}
