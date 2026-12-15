import { DOCTORS } from './clinic';
import { hashPassword } from './password';

export const DEMO_PASSWORD = 'Demo123!';

const USERS = [
  ['reception@shifacare.example', 'ShifaCare Reception', 'RECEPTION', null],
  ['bilal@shifacare.example', 'Bilal Hassan', 'PATIENT', null],
  ['usama@shifacare.example', 'Usama Tariq', 'PATIENT', null],
  ['rabia@shifacare.example', 'Rabia Anwar', 'PATIENT', null],
  ['hira@shifacare.example', 'Hira Siddiqui', 'PATIENT', null],
  ['nadia@shifacare.example', 'Dr. Nadia Rehman', 'DOCTOR', 'nadia'],
  ['kashif@shifacare.example', 'Dr. Kashif Mir', 'DOCTOR', 'kashif'],
  ['amna@shifacare.example', 'Dr. Amna Farooq', 'DOCTOR', 'amna'],
];

// email, doctor, date, time, for_whom, reason  — the exact 3 seeded appointments
const APPOINTMENTS = [
  ['bilal@shifacare.example', 'nadia', '2026-12-17', '11:00', null, 'General consultation'],
  ['usama@shifacare.example', 'kashif', '2026-12-16', '16:00', null, 'Dental check-up'],
  ['rabia@shifacare.example', 'amna', '2026-12-17', '11:00', 'Child', 'Child check-up'],
];

export async function seedCore(c) {
  for (const d of DOCTORS) {
    await c.query(
      `INSERT INTO doctors (id, name, specialty) VALUES ($1,$2,$3)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, specialty = EXCLUDED.specialty`,
      [d.id, d.name, d.specialty]
    );
  }
  for (const [email, name, role, doctorId] of USERS) {
    await c.query(
      `INSERT INTO users (email, name, role, password_hash, doctor_id) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (email) DO NOTHING`,
      [email, name, role, hashPassword(DEMO_PASSWORD), doctorId]
    );
  }
}

export async function seedAppointments(c) {
  for (const [email, doctorId, date, time, forWhom, reason] of APPOINTMENTS) {
    await c.query(
      `INSERT INTO appointments (patient_id, doctor_id, start_time, status, for_whom, reason)
       SELECT id, $2, $3::timestamptz, 'BOOKED', $4, $5 FROM users WHERE email = $1
       ON CONFLICT DO NOTHING`,
      [email, doctorId, `${date}T${time}:00+05:00`, forWhom, reason]
    );
  }
}

export async function seedAll(c) {
  await seedCore(c);
  await seedAppointments(c);
}

/** Wipes appointments, change log, chats, proposals — then restores the 3 seeded appointments. */
export async function resetDemo(c) {
  await c.query('TRUNCATE appointments, change_log, chat_messages, proposals, chat_state RESTART IDENTITY');
  await seedAppointments(c);
}
