// The ONLY tools the AI may call. None of them mutate appointments.
import { query } from './db';
import {
  DOCTORS, getDoctor, resolveDoctor, isValidDate, longDate, shortDate, daysText, lastSlot, getToday,
} from './clinic';
import {
  freeSlots, findAlternatives, groupAlt, validateSlot, listAppointments, getMyAppointment, createProposal,
} from './appointments';

export function listDoctors() {
  return DOCTORS.map((d) => ({
    id: d.id, name: d.name, specialty: d.specialty, days: daysText(d),
    hours: `${d.start}–${d.end}`, lastSlot: lastSlot(d), seesChildrenOnly: d.childrenOnly,
  }));
}

export async function getAvailableSlots({ doctor, date }) {
  const doc = resolveDoctor(doctor);
  if (!doc) return { ok: false, message: 'Unknown doctor. Call list_doctors to see valid doctors.' };
  if (!isValidDate(date)) return { ok: false, message: 'date must be YYYY-MM-DD.' };
  const { problem, slots } = await freeSlots(query, doc, date);
  const base = { ok: true, doctor: doc.name, date, longDate: longDate(date) };
  if (problem || !slots.length) {
    const alternatives = groupAlt(await findAlternatives(query, doc.id, date));
    return {
      ...base, available: false, code: problem?.code || 'FULL',
      reason: problem?.message || `${doc.name} is fully booked on ${longDate(date)}.`, alternatives,
    };
  }
  return { ...base, available: true, slots };
}

export async function getMyAppointments(ctx) {
  const rows = await listAppointments({ patientId: ctx.user.id, status: 'BOOKED' });
  return rows.map((a) => ({
    appointmentId: a.id, doctor: a.doctorName, specialty: a.specialty, date: a.date,
    longDate: a.longLabel, time: a.time, forWhom: a.forWhom, status: a.status,
  }));
}

/** Validates a requested change and stores it as a PENDING proposal. Returns a confirmation card. */
export async function proposeChange(ctx, args) {
  const user = ctx.user;
  const action = String(args.action || '').toUpperCase();
  if (!['BOOK', 'RESCHEDULE', 'CANCEL'].includes(action)) {
    return { ok: false, code: 'BAD_ACTION', message: 'action must be BOOK, RESCHEDULE or CANCEL.' };
  }

  let existing = null;
  if (action !== 'BOOK') {
    const id = Number(args.appointmentId);
    if (!id) return { ok: false, code: 'NEED_APPOINTMENT', message: 'appointmentId is required — call get_my_appointments first.' };
    existing = await getMyAppointment(id, user.id); // ownership enforced by patient_id = session user
    if (!existing || existing.status !== 'BOOKED') {
      return { ok: false, code: 'NOT_FOUND', message: 'No active appointment with that id belongs to this patient.' };
    }
  }

  const doc = resolveDoctor(args.doctor) || (existing && getDoctor(existing.doctorId));
  if (!doc) return { ok: false, code: 'NEED_DOCTOR', message: 'Doctor is required. Ask the patient which doctor.' };

  let card;
  const payload = { action, appointmentId: existing?.id || null, doctorId: doc.id, reason: args.reason ? String(args.reason).slice(0, 200) : null };

  if (action === 'CANCEL') {
    payload.doctorId = existing.doctorId;
    payload.date = existing.date;
    payload.time = existing.time;
    const d = getDoctor(existing.doctorId);
    card = {
      action, doctor: { id: d.id, name: d.name, specialty: d.specialty },
      from: { date: existing.date, time: existing.time, longDate: existing.longLabel }, to: null, forWhom: existing.forWhom,
    };
  } else {
    const date = args.date || existing?.date;
    const time = args.time || existing?.time;
    if (!date) return { ok: false, code: 'NEED_DATE', message: 'Date is required. Ask the patient which day.' };
    if (!time) return { ok: false, code: 'NEED_TIME', message: 'Time is required. Show available slots and ask which one.' };
    const forWhom = args.for_whom ? String(args.for_whom).slice(0, 60) : existing?.forWhom || null;
    if (doc.childrenOnly && !forWhom) {
      return { ok: false, code: 'NEED_CHILD', message: `${doc.name} is a paediatrician and sees children only. Ask which child the appointment is for (the child's name).` };
    }
    const v = await validateSlot(query, { doctorId: doc.id, date, time, excludeId: existing?.id });
    if (!v.ok) {
      const alternatives = groupAlt(await findAlternatives(query, doc.id, date));
      return { ok: false, code: v.code, message: v.message, doctor: doc.name, alternatives };
    }
    if (existing && existing.doctorId === doc.id && existing.date === date && existing.time === time) {
      return { ok: false, code: 'NO_CHANGE', message: 'That is already the current appointment slot.' };
    }
    Object.assign(payload, { date, time, forWhom });
    card = {
      action, doctor: { id: doc.id, name: doc.name, specialty: doc.specialty },
      from: existing ? { date: existing.date, time: existing.time, longDate: existing.longLabel, doctorName: existing.doctorName } : null,
      to: { date, time, longDate: longDate(date) }, forWhom,
    };
  }

  card.reason = payload.reason;
  card.proposalId = await createProposal(user, payload);
  card.status = 'PENDING';
  const summary =
    action === 'BOOK' ? `Book ${doc.name} on ${card.to.longDate} at ${card.to.time}`
    : action === 'RESCHEDULE' ? `Move appointment from ${card.from.longDate} at ${card.from.time} to ${card.to.longDate} at ${card.to.time} with ${doc.name}`
    : `Cancel appointment with ${doc.name} on ${card.from.longDate} at ${card.from.time}`;
  return {
    ok: true, proposalId: card.proposalId, summary, card,
    note: 'A confirmation card is now shown to the patient. NOTHING has been changed yet. Tell them to press Confirm (or reply Yes). Never say it is booked/moved/cancelled.',
  };
}

export { getToday, shortDate };
