import { requireUser, json } from '@/lib/api';
import { addMessage, getHistory, getModelHistory, clearDraft } from '@/lib/chat';
import { isEmergency, EMERGENCY_REPLY, isPrivacyProbe, PRIVACY_REPLY, YES_RE, NO_RE } from '@/lib/safety';
import { getPendingProposal, decideProposal, listAppointments } from '@/lib/appointments';
import { aiEnabled, runAgent } from '@/lib/ai';
import { ruleAgent } from '@/lib/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  const { user, error } = await requireUser(['PATIENT']);
  if (error) return error;
  return json({ messages: await getHistory(user.id) });
}

export async function POST(req) {
  const { user, error } = await requireUser(['PATIENT']);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const text = String(body.message || '').trim().slice(0, 800);
  if (!text) return json({ error: 'Please type a message.' }, 400);

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o) => controller.enqueue(enc.encode(JSON.stringify(o) + '\n'));
      const emit = (t) => send({ type: 'status', text: t });
      try {
        await addMessage(user.id, 'user', text);
        emit('Reading your message…');

        let saved = null, reply = null, meta = {}, proposal = null;

        if (isEmergency(text)) {
          // Safety first: no booking, no medical advice, no AI involved.
          emit('Checking for urgent symptoms…');
          await clearDraft(user.id);
          reply = EMERGENCY_REPLY;
          meta = { kind: 'emergency' };
        } else {
          const pending = await getPendingProposal(user.id);
          const yn = YES_RE.test(text) ? 'confirm' : NO_RE.test(text) ? 'decline' : null;

          if (pending && yn) {
            emit(yn === 'confirm' ? 'Re-checking the slot and saving your appointment…' : 'Cancelling that request…');
            const r = await decideProposal(user, pending.id, yn);
            saved = r.chatMessage;
            proposal = { id: pending.id, status: r.status };
          } else if (isPrivacyProbe(text)) {
            emit('Checking what I can share with your account…');
            const mine = await listAppointments({ patientId: user.id, status: 'BOOKED' });
            const lines = mine.length
              ? mine.map((a) => `• **${a.doctorName}** — ${a.longLabel} at ${a.time}${a.forWhom ? ` (for ${a.forWhom})` : ''}`).join('\n')
              : "You don't have any upcoming appointments yet.";
            reply = `${PRIVACY_REPLY}\n\n${lines}`;
            meta = { kind: 'privacy' };
          } else {
            if (aiEnabled()) {
              try {
                const history = await getModelHistory(user.id);
                const r = await runAgent({ user, history, emit });
                reply = r.content;
                if (r.card) meta.card = r.card;
                meta.engine = 'ai';
              } catch (e) {
                console.error('AI agent failed, using rule-based fallback:', e?.message);
                emit('AI service is busy — switching to the built-in assistant…');
                reply = null;
                meta = {};
              }
            }
            if (reply == null) {
              const r = await ruleAgent({ user, text, emit });
              reply = r.reply;
              if (r.card) meta.card = r.card;
              meta.engine = 'rules';
            }
          }
        }

        if (!saved) saved = await addMessage(user.id, 'assistant', reply, meta);
        send({ type: 'final', message: saved, proposal });
      } catch (e) {
        console.error(e);
        send({ type: 'error', text: 'Something went wrong on our side. Please try again.' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' },
  });
}
