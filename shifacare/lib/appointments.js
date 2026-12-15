// All appointment rules + the ONLY code that mutates the appointments table.
import crypto from 'crypto';
import { query, tx } from './db';
import { addMessage } from './chat';
import {
  TZ, getToday, getDoctor, addDays, longDate, shortDate, shortNoYear,
  gridFor, scheduleProblem, isPast, isValidDate,
} from './clinic';

const ts = (date, time) => `${date}T${time}:00+05:00`;

const SELECT = `SELECT a.id, a.patient_id, u.name AS patient_name, a.doctor_id, d.name AS doctor_name, d.specialty,
  to_char(a.start_time AT TIME ZONE '${TZ}', 'YYYY-MM-DD') AS date,
  to_char(a.start_time AT TIME ZONE '${TZ}', 'HH24:MI') AS time,
  a.status, a.for_whom, a.reason
  FROM appointments a JOIN users u ON u.id = a.patient_id JOIN doctors d ON d.id = a.doctor_id`;

const shape = (r) => ({
  id: r.id, patientId: r.patient_id, patientName: r.patient_name,
  doctorId: r.doctor_id, doctorName: r.doctor_name, specialty: r.specialty,
  date: r.date, time: r.time, dateLabel: shortDate(r.date), longLabel: longDate(r.date),
  status: r.status, forWhom: r.for_whom, reason: r.reason,
});

export async function listAppointments({ patientId, doctorId, date, status } = {}, q = query) {
  const w = [], p = [];
  if (patientId) { p.push(patientId); w.push(`a.patient_id = $${p.length}`); }
  if (doctorId) { p.push(doctorId); w.push(`a.doctor_id = $${p.length}`); }
  if (status) { p.push(status); w.push(`a.status = $${p.length}`); }
  if (date) { p.push(date); w.push(`to_char(a.start_time AT TIME ZONE '${TZ}', 'YYYY-MM-DD') = $${p.length}`); }
  const { rows } = await q(`${SELECT} ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY a.start_time, a.id`, p);
  return rows.map(shape);
}

export async function getMyAppointment(id, patientId, q = query) {
  const { rows } = await q(`${SELECT} WHERE a.id = $1 AND a.patient_id = $2`, [id, patientId]);
  return rows[0] ? shape(rows[0]) : null;
}

// ---------- availability ----------
async function bookedTimes(q, doctorId, date) {
  const { rows } = await q(
    `SELECT to_char(start_time AT TIME ZONE '${TZ}', 'HH24:MI') AS t FROM appointments
     WHERE doctor_id = $1 AND status = 'BOOKED' AND to_char(start_time AT TIME ZONE '${TZ}', 'YYYY-MM-DD') = $2`,
    [doctorId, date]
  );
  return rows.map((r) => r.t);
}

export async function freeSlots(q, doc, date) {
  const problem = scheduleProblem(doc, date, null);
  if (problem) return { problem, slots: [] };
  if (date < getToday()) {
    return { problem: { code: 'PAST', message: `${longDate(date)} is in the past (the clinic date is ${longDate(getToday())}).` }, slots: [] };
  }
  const booked = new Set(await bookedTimes(q, doc.id, date));
  return { problem: null, slots: gridFor(doc).filter((t) => !booked.has(t) && !isPast(date, t)) };
}

export async function findAlternatives(q, doctorId, fromDate, limit = 6) {
  const doc = getDoctor(doctorId);
  const start = isValidDate(fromDate) && fromDate >= getToday() ? fromDate : getToday();
  const out = [];
  for (let i = 0; i < 21 && out.length < limit; i++) {
    const day = addDays(start, i);
    const { slots } = await freeSlots(q, doc, day);
    for (const t of slots.slice(0, 4)) {
      if (out.length >= limit) break;
      out.push({ date: day, time: t });
    }
  }
  return out;
}

export function groupAlt(alts) {
  const m = new Map();
  for (const a of alts) {
    if (!m.has(a.date)) m.set(a.date, { date: a.date, longDate: longDate(a.date), times: [] });
    m.get(a.date).times.push(a.time);
  }
  return [...m.values()];
}
export const altText = (groups) => groups.map((g) => `• ${shortDate(g.date)}: ${g.times.join(', ')}`).join('\n');

/** Full server-side validation: working day, hours, 30-min grid, not past, slot free. */
export async function validateSlot(q, { doctorId, date, time, excludeId }) {
  const doc = getDoctor(doctorId);
  if (!doc) return { ok: false, code: 'NO_DOCTOR', message: 'Unknown doctor.' };
  if (!isValidDate(date)) return { ok: false, code: 'BAD_DATE', message: 'That date is not valid.' };
  if (!/^\d{2}:\d{2}$/.test(time || '')) return { ok: false, code: 'BAD_TIME', message: 'That time is not valid (use HH:MM).' };
  const p = scheduleProblem(doc, date, time);
  if (p) return { ok: false, ...p };
  if (isPast(date, time)) {
    return { ok: false, code: 'PAST', message: `${longDate(date)} at ${time} has already passed (the clinic date is ${longDate(getToday())}, 09:00).` };
  }
  const { rows } = await q(
    `SELECT 1 FROM appointments WHERE doctor_id = $1 AND status = 'BOOKED' AND start_time = $2::timestamptz
     AND ($3::int IS NULL OR id <> $3::int)`,
    [doctorId, ts(date, time), excludeId ?? null]
  );
  if (rows.length) return { ok: false, code: 'TAKEN', message: `${doc.name} is already booked on ${longDate(date)} at ${time}.` };
  return { ok: true };
}

// ---------- change log ----------
async function log(q, { appointmentId, action, summary, actor, patient, doctor }) {
  await q(
    `INSERT INTO change_log (appointment_id, action, summary, actor_id, actor_name, actor_role, patient_name, doctor_name)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [appointmentId, action, summary, actor.id, actor.name, actor.role, patient, doctor]
  );
}
export async function listChangeLog() {
  const { rows } = await query('SELECT * FROM change_log ORDER BY id DESC LIMIT 200');
  return rows.map((r) => ({
    id: r.id, appointmentId: r.appointment_id, action: r.action, summary: r.summary,
    actorName: r.actor_name, actorRole: r.actor_role, patientName: r.patient_name, doctorName: r.doctor_name,
    createdAt: r.created_at,
  }));
}

// ---------- proposals (AI never writes appointments; it only creates these) ----------
export async function createProposal(user, payload) {
  const id = crypto.randomUUID();
  await query(`UPDATE proposals SET status='SUPERSEDED', resolved_at=now() WHERE user_id=$1 AND status='PENDING'`, [user.id]);
  await query('INSERT INTO proposals (id, user_id, payload) VALUES ($1,$2,$3)', [id, user.id, JSON.stringify(payload)]);
  return id;
}
export async function getPendingProposal(userId) {
  const { rows } = await query(
    `SELECT id, payload FROM proposals WHERE user_id=$1 AND status='PENDING' ORDER BY created_at DESC LIMIT 1`, [userId]
  );
  return rows[0] || null;
}

async function apply(q, user, pl, doc) {
  const actor = user.name;
  if (pl.action === 'BOOK') {
    const v = await validateSlot(q, { doctorId: doc.id, date: pl.date, time: pl.time });
    if (!v.ok) return v;
    const { rows } = await q(
      `INSERT INTO appointments (patient_id, doctor_id, start_time, status, for_whom, reason)
       VALUES ($1,$2,$3::timestamptz,'BOOKED',$4,$5) RETURNING id`,
      [user.id, doc.id, ts(pl.date, pl.time), pl.forWhom || null, pl.reason || null]
    );
    await log(q, {
      appointmentId: rows[0].id, action: 'BOOKED', actor: user, patient: user.name, doctor: doc.name,
      summary: `Booked ${shortNoYear(pl.date)} ${pl.time}${pl.forWhom ? ` (for ${pl.forWhom})` : ''} by ${actor}`,
    });
    return { ok: true, message: `✅ Confirmed! Your appointment with **${doc.name}** is booked for **${longDate(pl.date)} at ${pl.time}**.` };
  }

  const { rows } = await q(`${SELECT} WHERE a.id = $1 AND a.patient_id = $2 FOR UPDATE OF a`, [pl.appointmentId, user.id]);
  const old = rows[0] ? shape(rows[0]) : null;
  if (!old || old.status !== 'BOOKED') return { ok: false, code: 'NOT_ACTIVE', message: 'That appointment is no longer active.' };

  if (pl.action === 'CANCEL') {
    await q(`UPDATE appointments SET status='CANCELLED', updated_at=now() WHERE id=$1`, [old.id]);
    await log(q, {
      appointmentId: old.id, action: 'CANCELLED', actor: user, patient: old.patientName, doctor: old.doctorName,
      summary: `Cancelled ${shortNoYear(old.date)} ${old.time} by ${actor}`,
    });
    return { ok: true, message: `✅ Done. Your appointment with **${old.doctorName}** on **${longDate(old.date)} at ${old.time}** has been cancelled.` };
  }

  // RESCHEDULE
  const v = await validateSlot(q, { doctorId: doc.id, date: pl.date, time: pl.time, excludeId: old.id });
  if (!v.ok) return v;
  await q(
    `UPDATE appointments SET doctor_id=$2, start_time=$3::timestamptz, for_whom=COALESCE($4, for_whom), updated_at=now() WHERE id=$1`,
    [old.id, doc.id, ts(pl.date, pl.time), pl.forWhom || null]
  );
  const docChanged = old.doctorId !== doc.id;
  await log(q, {
    appointmentId: old.id, action: 'RESCHEDULED', actor: user, patient: old.patientName, doctor: doc.name,
    summary: `Rescheduled from ${shortNoYear(old.date)} ${old.time}${docChanged ? ` (${old.doctorName})` : ''} to ${shortNoYear(pl.date)} ${pl.time}${docChanged ? ` (${doc.name})` : ''} by ${actor}`,
  });
  return {
    ok: true,
    message: `✅ Done! Your appointment with **${doc.name}** has been moved from ${longDate(old.date)} at ${old.time} to **${longDate(pl.date)} at ${pl.time}**.`,
  };
}

/** Commits a proposal after re-validating everything. Called by the Confirm button / a "Yes" reply. */
export async function decideProposal(user, proposalId, decision) {
  let out;

  if (decision === 'decline') {
    const { rowCount } = await query(
      `UPDATE proposals SET status='DECLINED', resolved_at=now() WHERE id=$1 AND user_id=$2 AND status='PENDING'`,
      [proposalId, user.id]
    );
    out = rowCount
      ? { ok: true, status: 'DECLINED', message: 'No problem — I have left your appointments unchanged.' }
      : { ok: false, status: 'EXPIRED', message: 'That request is no longer pending.' };
  } else {
    await tx(async (c) => {
      const q = (t, p) => c.query(t, p);
      const { rows } = await q('SELECT * FROM proposals WHERE id=$1 AND user_id=$2 FOR UPDATE', [proposalId, user.id]);
      const p = rows[0];
      if (!p) { out = { ok: false, status: 'MISSING', message: 'I could not find that confirmation request.' }; return; }
      if (p.status !== 'PENDING') {
        out = { ok: false, status: p.status, message: `That request was already ${p.status.toLowerCase()} — nothing was changed.` };
        return;
      }
      const pl = p.payload;
      const doc = getDoctor(pl.doctorId);
      await q('SAVEPOINT act');
      let result;
      try {
        result = await apply(q, user, pl, doc);
      } catch (e) {
        if (e.code !== '23505') throw e; // unique index caught a race → slot was just taken
        await q('ROLLBACK TO SAVEPOINT act');
        result = { ok: false, code: 'TAKEN', message: `${doc.name} was just booked at ${pl.time} on ${longDate(pl.date)} by someone else.` };
      }
      if (!result.ok) {
        const groups = groupAlt(await findAlternatives(q, doc.id, pl.date));
        if (groups.length) result.message = `⚠️ I couldn't complete that: ${result.message}\n\nNearest free slots with ${doc.name}:\n${altText(groups)}`;
        else result.message = `⚠️ I couldn't complete that: ${result.message}`;
      }
      await q('UPDATE proposals SET status=$2, resolved_at=now() WHERE id=$1', [proposalId, result.ok ? 'CONFIRMED' : 'FAILED']);
      out = { ...result, status: result.ok ? 'CONFIRMED' : 'FAILED' };
    });
  }

  const chatMessage = await addMessage(user.id, 'assistant', out.message, { kind: 'result' });
  return { ok: out.ok, status: out.status, message: out.message, chatMessage };
}

/** Reception-only direct cancellation (still audit-logged). */
export async function receptionCancel(user, id) {
  return tx(async (c) => {
    const q = (t, p) => c.query(t, p);
    const { rows } = await q(`${SELECT} WHERE a.id = $1 FOR UPDATE OF a`, [id]);
    const a = rows[0] ? shape(rows[0]) : null;
    if (!a || a.status !== 'BOOKED') return { ok: false, message: 'That appointment is not active.' };
    await q(`UPDATE appointments SET status='CANCELLED', updated_at=now() WHERE id=$1`, [id]);
    await log(q, {
      appointmentId: id, action: 'CANCELLED', actor: user, patient: a.patientName, doctor: a.doctorName,
      summary: `Cancelled ${shortNoYear(a.date)} ${a.time} (${a.patientName} with ${a.doctorName}) by ${user.name} (Reception)`,
    });
    return { ok: true };
  });
}
