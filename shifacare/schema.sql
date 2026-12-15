-- ShifaCare Family Clinic — PostgreSQL schema (idempotent; safe to run repeatedly).
-- The app also runs this automatically on first request, so running it manually is optional.

CREATE TABLE IF NOT EXISTS doctors (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  specialty  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  role           TEXT NOT NULL CHECK (role IN ('RECEPTION','PATIENT','DOCTOR')),
  password_hash  TEXT NOT NULL,
  doctor_id      TEXT REFERENCES doctors(id)
);

CREATE TABLE IF NOT EXISTS appointments (
  id          SERIAL PRIMARY KEY,
  patient_id  INT  NOT NULL REFERENCES users(id),
  doctor_id   TEXT NOT NULL REFERENCES doctors(id),
  start_time  TIMESTAMPTZ NOT NULL,            -- 30-minute slot start (clinic time = Asia/Karachi, UTC+5)
  status      TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED','CANCELLED')),
  for_whom    TEXT,                            -- e.g. child's name for paediatric visits
  reason      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Double-booking is physically impossible: one BOOKED row per doctor per slot.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_doctor_slot_booked
  ON appointments (doctor_id, start_time) WHERE status = 'BOOKED';
CREATE INDEX IF NOT EXISTS idx_appt_patient ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS idx_appt_start   ON appointments (start_time);

-- Audit log shown on the Reception screen.
CREATE TABLE IF NOT EXISTS change_log (
  id              SERIAL PRIMARY KEY,
  appointment_id  INT,
  action          TEXT NOT NULL,               -- BOOKED | RESCHEDULED | CANCELLED
  summary         TEXT NOT NULL,
  actor_id        INT,
  actor_name      TEXT,
  actor_role      TEXT,
  patient_name    TEXT,
  doctor_name     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content     TEXT NOT NULL,
  meta        JSONB,                           -- { card, kind, engine }
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages (user_id, id);

-- Changes proposed by the AI. Nothing touches `appointments` until a human confirms.
CREATE TABLE IF NOT EXISTS proposals (
  id           TEXT PRIMARY KEY,
  user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payload      JSONB NOT NULL,
  status       TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | CONFIRMED | DECLINED | FAILED | SUPERSEDED
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_prop_user ON proposals (user_id, status);

-- Conversation memory for the rule-based fallback assistant.
CREATE TABLE IF NOT EXISTS chat_state (
  user_id  INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  draft    JSONB
);
