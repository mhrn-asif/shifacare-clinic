// Lightweight English + Roman Urdu intent / entity parser used by the rule-based fallback.
import { getToday, addDays, isValidDate, resolveWeekday } from './clinic';

const pad = (n) => String(n).padStart(2, '0');

const WD = {
  sunday: 0, sun: 0, itwar: 0, ittwar: 0,
  monday: 1, mon: 1, peer: 1, pir: 1,
  tuesday: 2, tues: 2, tue: 2, mangal: 2,
  wednesday: 3, wed: 3, budh: 3,
  thursday: 4, thurs: 4, thur: 4, thu: 4, jumeraat: 4, jumerat: 4,
  friday: 5, fri: 5, juma: 5, jumma: 5, jumah: 5,
  saturday: 6, sat: 6,
};
const WD_RE = new RegExp(`\\b(?:(next|agle|agla)\\s+)?(${Object.keys(WD).sort((a, b) => b.length - a.length).join('|')})\\b`, 'g');
const MON = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec';
const MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function mkTime(h, m, ap) {
  h = +h; m = +m;
  if (ap === 'pm' && h < 12) h += 12;
  else if (ap === 'am' && h === 12) h = 0;
  else if (!ap && h >= 1 && h <= 7) h += 12; // clinic afternoons: "4" means 16:00
  if (h > 23 || m > 59) return null;
  return `${pad(h)}:${pad(m)}`;
}

export function parseMessage(text) {
  let s = ` ${String(text).toLowerCase().replace(/[’]/g, "'")} `;
  const found = [];
  const year = getToday().slice(0, 4);
  const take = (re, fn) => {
    s = s.replace(re, (...m) => {
      const offset = m[m.length - 2];
      const d = fn(m);
      if (d && isValidDate(d)) found.push({ idx: offset, date: d });
      return ' '.repeat(m[0].length);
    });
  };

  take(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => `${m[1]}-${m[2]}-${m[3]}`);
  take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${MON})\\b(?:\\s*,?\\s*(\\d{4}))?`, 'g'),
    (m) => `${m[3] || year}-${pad(MON3.indexOf(m[2].slice(0, 3)) + 1)}-${pad(m[1])}`);
  take(new RegExp(`\\b(${MON})\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b(?:\\s*,?\\s*(\\d{4}))?`, 'g'),
    (m) => `${m[3] || year}-${pad(MON3.indexOf(m[1].slice(0, 3)) + 1)}-${pad(m[2])}`);
  take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g,
    (m) => `${m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : year}-${pad(m[2])}-${pad(m[1])}`);
  take(/\b(day after tomorrow|parson|parso|parsoon|parsun)\b/g, () => addDays(getToday(), 2));
  take(/\b(tomorrow|tmrw|tommorow|kal|kl)\b/g, () => addDays(getToday(), 1));
  take(/\b(today|aaj|aj|abhi)\b/g, () => getToday());
  take(WD_RE, (m) => resolveWeekday(WD[m[2]], !!m[1]));

  found.sort((a, b) => a.idx - b.idx);
  const dates = found.map((f) => f.date);

  let time = null;
  const tryTime = (re, fn) => {
    if (time) return;
    s = s.replace(re, (...m) => { time = fn(m); return ' '.repeat(m[0].length); });
  };
  tryTime(/\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\b/, (m) => mkTime(m[1], m[2], m[3]));
  tryTime(/\b(\d{1,2})\s*(am|pm)\b/, (m) => mkTime(m[1], 0, m[2]));
  tryTime(/\b(\d{1,2})\s*(?:baje|bje)\b/, (m) => mkTime(m[1], 0, null));
  tryTime(/\bat\s+(\d{1,2})\b/, (m) => mkTime(m[1], 0, null));

  const t = String(text).toLowerCase();
  let doctor = null;
  if (/nadia/.test(t)) doctor = 'nadia';
  else if (/kashif/.test(t)) doctor = 'kashif';
  else if (/amna/.test(t)) doctor = 'amna';
  else if (/dentist|dental|\bdant\b|daant|teeth|tooth/.test(t)) doctor = 'kashif';
  else if (/p(a)?ediatric|child specialist|bachon|bachchon|bacho\b/.test(t)) doctor = 'amna';
  else if (/general (physician|doctor)|\bgp\b/.test(t)) doctor = 'nadia';

  let forWhom = null;
  const nameM = t.match(/\b(?:named|name is|naam)\s+([a-z]{2,20})/);
  if (nameM) forWhom = nameM[1][0].toUpperCase() + nameM[1].slice(1);
  else if (/\b(my\s+)?(son|daughter|child|kid|baby|boy|girl)\b|\b(beta|beti|bacha|bachi|bachay|bachon|bachche)\b/.test(t)) forWhom = 'Child';
  if (!doctor && /\b(son|daughter|child|kid|baby|beta|beti|bacha|bachi|bachay|bachon)\b/.test(t)) doctor = 'amna';
  if (!doctor && /fever|bukhar|\bflu\b|cough|khansi|headache|sar\s*dard|stomach|pait|checkup|check-up|general/.test(t)) doctor = 'nadia';

  const hasCancel = /\b(cancel\w*|cancle|radd|khatam|hata\s?do|mat\s+rakho|delete)\b/.test(t);
  const hasResched = /\b(re-?sched\w*|move|shift|postpone|change|swap|badal\w*|tabdeel\w*|busy|mashroof|free nahi|nahi aa|nahin aa)\b/.test(t);
  const hasList = /\b(my\s+(appointments?|bookings?)|meri\s+(appointments?|booking)|upcoming|what do i have|appointment status|list my)\b/.test(t) || /\bshow (me )?my\b/.test(t) || /\bkab hai\b/.test(t);
  const hasBook = /\b(book\w*|schedule|chahiye|chahiyea|lena hai|leni hai|see a doctor|make an appointment|need an appointment|want an appointment|fix an appointment)\b/.test(t);
  const hasAvail = /\b(available|availability|free|slots?|khali|open)\b/.test(t);
  const hasDoctors = /(list|show|which|what|who|kaun|konse|kon se).{0,25}\b(doctors?|specialists?)\b|\b(doctor|clinic)\s*(timings?|hours|schedule)\b|\btimings?\b/.test(t);
  const greeting = /^\s*(hi|hello|hey|salam|assalam\w*|aoa|salaam|good (morning|afternoon|evening))\b/.test(t) && t.length < 40;

  let intent = null;
  if (hasCancel) intent = 'CANCEL';
  else if (hasResched) intent = 'RESCHEDULE';
  else if (hasList) intent = 'LIST';
  else if (hasBook) intent = 'BOOK';
  else if (hasAvail) intent = 'AVAIL';
  else if (hasDoctors) intent = 'DOCTORS';
  else if (greeting) intent = 'GREETING';
  else if (/\bappointment\b/.test(t) && (doctor || dates.length)) intent = 'BOOK';

  return { intent, dates, time, doctor, forWhom };
}
