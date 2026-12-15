// Single source of truth for the clinic calendar, doctors and slot rules.
export const TZ = 'Asia/Karachi';
export const CLINIC_NAME = 'ShifaCare Family Clinic, Islamabad';
export const NOW_TIME = '09:00';
export const getToday = () => process.env.CLINIC_TODAY || '2026-12-15';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => String(n).padStart(2, '0');

// days: JS weekday numbers (0 = Sunday … 6 = Saturday)
export const DOCTORS = [
  { id: 'nadia', name: 'Dr. Nadia Rehman', specialty: 'General Physician', days: [1, 2, 3, 4, 5], start: '10:00', end: '13:00', childrenOnly: false },
  { id: 'kashif', name: 'Dr. Kashif Mir', specialty: 'Dentist', days: [1, 3, 5], start: '15:00', end: '18:00', childrenOnly: false },
  { id: 'amna', name: 'Dr. Amna Farooq', specialty: 'Paediatrician', days: [2, 4], start: '11:00', end: '14:00', childrenOnly: true },
];
export const getDoctor = (id) => DOCTORS.find((d) => d.id === id) || null;

export function resolveDoctor(q) {
  if (!q) return null;
  const s = String(q).toLowerCase().trim();
  if (s.length < 3) return null;
  return (
    DOCTORS.find((d) => d.id === s) ||
    DOCTORS.find((d) => d.name.toLowerCase().includes(s) || s.includes(d.id) || s.includes(d.name.toLowerCase())) ||
    DOCTORS.find((d) => d.specialty.toLowerCase().includes(s)) ||
    (/dent|tooth|teeth|dant/.test(s) ? getDoctor('kashif') : null) ||
    (/p(a)?ediatric|child|kids?/.test(s) ? getDoctor('amna') : null) ||
    (/general|\bgp\b|physician/.test(s) ? getDoctor('nadia') : null)
  );
}

// ---------- date helpers (pure YYYY-MM-DD strings, no timezone surprises) ----------
export function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}
export const dow = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
export function addDays(s, n) {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekdayName = (s) => WEEKDAYS[dow(s)];
const parts = (s) => s.split('-').map(Number);
export function longDate(s) {
  const [y, m, d] = parts(s);
  return `${weekdayName(s)} ${d} ${MONTHS[m - 1]} ${y}`;
}
export function shortDate(s) {
  const [y, m, d] = parts(s);
  return `${weekdayName(s).slice(0, 3)} ${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}
export function shortNoYear(s) {
  const [, m, d] = parts(s);
  return `${weekdayName(s).slice(0, 3)} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

/** "next <weekday>" = that weekday in the following calendar week (Mon–Sun). */
export function resolveWeekday(wd, next) {
  const today = getToday();
  if (!next) return addDays(today, (wd - dow(today) + 7) % 7);
  const toNextMonday = ((8 - dow(today)) % 7) || 7;
  return addDays(today, toNextMonday + ((wd + 6) % 7));
}

export function relativeDates() {
  const t = getToday();
  const rows = [
    ['today / aaj', t],
    ['tomorrow / kal', addDays(t, 1)],
    ['day after tomorrow / parson', addDays(t, 2)],
  ];
  [1, 2, 3, 4, 5, 6, 0].forEach((wd) => rows.push([WEEKDAYS[wd], resolveWeekday(wd, false)]));
  [1, 2, 3, 4, 5].forEach((wd) => rows.push([`next ${WEEKDAYS[wd]}`, resolveWeekday(wd, true)]));
  return rows.map(([k, d]) => ({ phrase: k, date: d, label: longDate(d), closed: [0, 6].includes(dow(d)) }));
}

// ---------- slot helpers ----------
export const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export function gridFor(doc) {
  const out = [];
  for (let m = toMin(doc.start); m <= toMin(doc.end) - 30; m += 30) out.push(fromMin(m));
  return out;
}
export const lastSlot = (doc) => gridFor(doc).slice(-1)[0];
export const daysText = (doc) => doc.days.map((d) => WEEKDAYS[d].slice(0, 3)).join(', ');
export const isPast = (date, time) => `${date} ${time || '23:59'}` < `${getToday()} ${NOW_TIME}`;

/** Static rules (no DB): closed days, doctor's days, 30-min grid / working hours. */
export function scheduleProblem(doc, date, time) {
  const w = dow(date);
  if (w === 0 || w === 6) {
    return { code: 'CLOSED', message: `ShifaCare is closed on ${WEEKDAYS[w]}s, so ${longDate(date)} is not available.` };
  }
  if (!doc.days.includes(w)) {
    return { code: 'NOT_WORKING_DAY', message: `${doc.name} (${doc.specialty}) does not see patients on ${WEEKDAYS[w]}s — their days are ${daysText(doc)}.` };
  }
  if (time != null && !gridFor(doc).includes(time)) {
    return { code: 'OUTSIDE_HOURS', message: `${time} is not a bookable slot for ${doc.name}. Slots run every 30 minutes from ${doc.start} to ${lastSlot(doc)} (last slot starts 30 minutes before closing at ${doc.end}).` };
  }
  return null;
}
