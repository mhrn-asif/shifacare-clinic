// Rule-based assistant: used automatically if the LLM is not configured or is rate-limited.
// It shares the exact same tools/validation as the AI path, so guardrails are identical.
import { DOCTORS, getDoctor, longDate, shortDate, daysText, lastSlot } from './clinic';
import { parseMessage } from './nlu';
import { loadDraft, saveDraft, clearDraft } from './chat';
import { listAppointments, altText } from './appointments';
import * as tools from './tools';

const first = (name) => name.split(' ')[0];
const doctorLines = () =>
  DOCTORS.map((d) => `• **${d.name}** — ${d.specialty} · ${daysText(d)} · ${d.start}–${d.end} (last slot ${lastSlot(d)})`).join('\n');

function apptLine(a) {
  return `• **${a.doctorName}** — ${a.longLabel} at ${a.time}${a.forWhom ? ` (for ${a.forWhom})` : ''}`;
}

function failureReply(res, docName) {
  let out = res.message;
  if (res.alternatives?.length) {
    out += `\n\nHere are the nearest free slots with ${docName || res.doctor}:\n${altText(res.alternatives)}\n\nWhich one would you like?`;
  }
  return out;
}

function cardReply(res) {
  const c = res.card;
  const who = c.forWhom && c.forWhom !== 'Child' ? ` for ${c.forWhom}` : '';
  let reply;
  if (c.action === 'BOOK') reply = `I can book you${who} with **${c.doctor.name}** on **${c.to.longDate} at ${c.to.time}**. Please confirm below (or reply **Yes**).`;
  else if (c.action === 'RESCHEDULE') reply = `I can move your appointment with **${c.doctor.name}** from ${c.from.longDate} at ${c.from.time} to **${c.to.longDate} at ${c.to.time}**. Please confirm below (or reply **Yes**).`;
  else reply = `Just checking — cancel your appointment with **${c.doctor.name}** on **${c.from.longDate} at ${c.from.time}**? Please confirm below (or reply **Yes**).`;
  return { reply, card: c };
}

export async function ruleAgent({ user, text, emit }) {
  const p = parseMessage(text);
  let draft = await loadDraft(user.id);
  let intent = p.intent;

  // Continue an unfinished task ("Friday" / "11:00" / "Dr. Nadia" as a follow-up answer)
  if (!intent && draft.action && (p.dates.length || p.time || p.doctor || draft.awaiting)) intent = draft.action;
  if (!intent) {
    return { reply: `I can help you **book**, **reschedule** or **cancel** a ShifaCare appointment, check **available slots**, or show **your appointments**. Try: _"Book a dentist for Wednesday"_ or _"parson busy hoon, Friday kar do"_.` };
  }
  if (draft.action !== intent) draft = { action: intent };

  // ----- simple intents -----
  if (intent === 'GREETING') {
    await clearDraft(user.id);
    return { reply: `Assalam o Alaikum ${first(user.name)}! 👋 I'm the ShifaCare booking assistant. I can book, reschedule or cancel appointments, and show free slots. What would you like to do?` };
  }
  if (intent === 'DOCTORS') {
    emit('Looking up our doctors and their timings…');
    return { reply: `Here are our doctors (clinic closed Saturday & Sunday; 30-minute slots):\n\n${doctorLines()}` };
  }
  if (intent === 'LIST') {
    emit('Fetching your appointments…');
    const mine = await listAppointments({ patientId: user.id, status: 'BOOKED' });
    if (!mine.length) return { reply: `You have no upcoming appointments yet. Would you like to book one?` };
    return { reply: `Your upcoming appointments:\n\n${mine.map(apptLine).join('\n')}` };
  }

  // ----- merge what we learned this turn into the draft -----
  if (p.doctor) draft.doctor = p.doctor;
  if (p.forWhom) draft.forWhom = p.forWhom;
  if (draft.awaiting === 'forWhom' && !p.forWhom && !p.doctor && !p.dates.length && !p.time) {
    const cleaned = text.replace(/^(it'?s|its|it is|my (child|son|daughter)('s name)? is|name is|for)\s+/i, '').trim().slice(0, 40);
    if (cleaned && !/^(no|nahi|nahin)\b/i.test(cleaned)) draft.forWhom = cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  if (p.time) draft.time = p.time;
  if (intent === 'RESCHEDULE') {
    if (p.dates.length > 1) { draft.sourceDate = p.dates[0]; draft.date = p.dates[p.dates.length - 1]; }
    else if (p.dates.length === 1) draft.date = p.dates[0];
  } else if (intent === 'CANCEL') {
    if (p.dates.length) draft.date = p.dates[0];
  } else if (p.dates.length) draft.date = p.dates[p.dates.length - 1];
  if (draft.awaiting !== 'forWhom') delete draft.awaiting;

  const save = async (d) => saveDraft(user.id, d);

  // ----- availability -----
  if (intent === 'AVAIL') {
    if (!draft.doctor) { await save(draft); return { reply: `Which doctor would you like to check?\n\n${doctorLines()}` }; }
    const doc = getDoctor(draft.doctor);
    if (!draft.date) { await save(draft); return { reply: `Which day should I check for ${doc.name}? They see patients on ${daysText(doc)}.` }; }
    emit(`Checking ${doc.name}'s availability on ${longDate(draft.date)}…`);
    const r = await tools.getAvailableSlots({ doctor: doc.id, date: draft.date });
    if (!r.available) {
      await save({ action: 'BOOK', doctor: doc.id });
      return { reply: `${r.reason}\n\nNearest free slots with ${doc.name}:\n${altText(r.alternatives)}\n\nTell me which one you'd like and I'll set it up.` };
    }
    await save({ action: 'BOOK', doctor: doc.id, date: draft.date });
    return { reply: `${doc.name} is free on **${r.longDate}** at: ${r.slots.join(', ')}.\n\nWhich time would you like?` };
  }

  // ----- BOOK -----
  if (intent === 'BOOK') {
    if (!draft.doctor) { await save(draft); return { reply: `Happy to help you book. Which doctor would you like to see?\n\n${doctorLines()}` }; }
    const doc = getDoctor(draft.doctor);
    if (doc.childrenOnly && !draft.forWhom) {
      await save({ ...draft, awaiting: 'forWhom' });
      return { reply: `${doc.name} is our paediatrician and sees **children only**. Who is the appointment for? Please tell me your child's name.` };
    }
    if (!draft.date) { await save(draft); return { reply: `${doc.name} (${doc.specialty}) sees patients ${daysText(doc)}, ${doc.start}–${doc.end}. Which day works for you?` }; }
    emit(`Checking ${doc.name}'s availability on ${longDate(draft.date)}…`);
    if (!draft.time) {
      const r = await tools.getAvailableSlots({ doctor: doc.id, date: draft.date });
      if (!r.available) {
        await save({ ...draft, date: undefined });
        return { reply: `${r.reason}\n\nNearest free slots with ${doc.name}:\n${altText(r.alternatives)}\n\nWhich one would you like?` };
      }
      await save(draft);
      return { reply: `${doc.name} is free on **${r.longDate}** at: ${r.slots.join(', ')}.\n\nWhich time would you like?` };
    }
    emit(`Validating ${doc.name} on ${longDate(draft.date)} at ${draft.time} and preparing your confirmation…`);
    const res = await tools.proposeChange({ user }, { action: 'BOOK', doctor: doc.id, date: draft.date, time: draft.time, for_whom: draft.forWhom });
    if (!res.ok) {
      await save({ ...draft, time: undefined, date: ['CLOSED', 'NOT_WORKING_DAY', 'PAST'].includes(res.code) ? undefined : draft.date });
      return { reply: failureReply(res, doc.name) };
    }
    await clearDraft(user.id);
    return cardReply(res);
  }

  // ----- RESCHEDULE / CANCEL: pick the appointment -----
  emit('Fetching your appointments…');
  const mine = await listAppointments({ patientId: user.id, status: 'BOOKED' });
  const verb = intent === 'CANCEL' ? 'cancel' : 'reschedule';
  if (!mine.length) { await clearDraft(user.id); return { reply: `You don't have any upcoming appointments to ${verb}. Would you like to book one?` }; }

  let pool = mine;
  if (draft.appointmentId) pool = mine.filter((a) => a.id === draft.appointmentId);
  else {
    if (draft.doctor) { const f = pool.filter((a) => a.doctorId === draft.doctor); if (f.length) pool = f; }
    const sel = intent === 'RESCHEDULE' ? draft.sourceDate : draft.date;
    if (sel) { const f = pool.filter((a) => a.date === sel); if (f.length) pool = f; }
  }
  if (!pool.length) pool = mine;
  if (pool.length > 1) {
    await save(draft);
    return { reply: `Which appointment would you like to ${verb}?\n\n${pool.map(apptLine).join('\n')}\n\nTell me the doctor's name or the date.` };
  }
  const appt = pool[0];
  draft.appointmentId = appt.id;

  if (intent === 'CANCEL') {
    emit(`Preparing cancellation for ${appt.doctorName} on ${appt.longLabel}…`);
    const res = await tools.proposeChange({ user }, { action: 'CANCEL', appointmentId: appt.id });
    await clearDraft(user.id);
    return res.ok ? cardReply(res) : { reply: res.message };
  }

  // RESCHEDULE
  if (!draft.date || (draft.date === appt.date && !draft.time)) {
    delete draft.date;
    await save(draft);
    return { reply: `Your appointment with **${appt.doctorName}** is currently on ${appt.longLabel} at ${appt.time}. Which day (and time) would you like to move it to? They see patients ${daysText(getDoctor(appt.doctorId))}.` };
  }
  const time = draft.time || appt.time; // "Friday kar do" keeps the same time of day
  emit(`Checking ${appt.doctorName}'s availability on ${longDate(draft.date)}…`);
  const res = await tools.proposeChange({ user }, { action: 'RESCHEDULE', appointmentId: appt.id, doctor: appt.doctorId, date: draft.date, time });
  if (!res.ok) {
    await save({ ...draft, time: undefined, date: ['CLOSED', 'NOT_WORKING_DAY', 'PAST'].includes(res.code) ? undefined : draft.date });
    return { reply: failureReply(res, appt.doctorName) };
  }
  await clearDraft(user.id);
  return cardReply(res);
}
