# 🏥 ShifaCare Family Clinic — AI Booking Assistant

An AI-powered clinic appointment booking, rescheduling, and reception management assistant built for **ShifaCare Family Clinic, Islamabad**. Patients chat in plain English or **Roman Urdu** to check real schedules, confirm changes safely, and prevent double bookings.

---

## 🔗 Important Links
- **Live Deployed App:** https://vercel.app
- **Demo Video (Google Drive):** [Paste Google Drive Link Here]
- **GitHub Repository:** [Paste GitHub Repository URL Here]

---

## 👥 Team Details
- **Team Name:** [Your Team Name]
- **Team Members:**
  - [Member 1 Name]
  - [Member 2 Name]
  - [Member 3 Name]
  - [Member 4 Name]

---

## ✨ Key Features
- **Conversational AI Assistant (English + Roman Urdu):** Understands natural requests (e.g., *"I'm busy the day after tomorrow, move my appointment to Friday"* or *"parson busy hoon, Friday kar do"*) relative to the fixed demo date (`Tue 15 Dec 2026`).
- **Strict Confirmation Flow:** Never modifies bookings without explicit user confirmation via interactive **Confirm / Cancel** action cards.
- **Zero Double-Booking Guarantee:** Backend schedule validation + PostgreSQL partial `UNIQUE` index (`doctor, start_time WHERE status = 'BOOKED'`) prevents conflicting bookings.
- **Reception Admin Dashboard:** Real-time view of all clinic appointments, doctor/date filters, **Change History Audit Log**, and a 1-click **Reset Demo Data** button.
- **Safety & Privacy Guardrails:** Blocks emergency symptom bookings (directing to `1122`), prevents cross-patient data leaks, and rejects out-of-hours or weekend requests with real free alternatives.

---

## 🛠️ Tech Stack
- **Frontend:** Next.js (App Router), React, Tailwind CSS
- **Backend:** Next.js API Routes (Deployed on Vercel)
- **Database:** PostgreSQL (Neon Serverless Postgres)
- **AI Engine:** OpenAI-compatible Tool Calling + Deterministic Rule Fallback

---

## 🔐 Demo Login Credentials
*All demo accounts use password:* `Demo123!`

| Role | Email | Password |
| :--- | :--- | :--- |
| **Reception (Admin)** | `reception@shifacare.example` | `Demo123!` |
| **Patient (Bilal Hassan)** | `bilal@shifacare.example` | `Demo123!` |
| **Patient (Usama Tariq)** | `usama@shifacare.example` | `Demo123!` |
| **Patient (Rabia Anwar)** | `rabia@shifacare.example` | `Demo123!` |
| **Patient (Hira Siddiqui)** | `hira@shifacare.example` | `Demo123!` |
| **Doctors (Bonus View)** | `nadia@shifacare.example` / `kashif@shifacare.example` / `amna@shifacare.example` | `Demo123!` |

---

## ⚙️ Local Setup & Environment Variables
1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure:
   - `DATABASE_URL` — PostgreSQL connection string
   - `DATABASE_SSL` — `true`
   - `SESSION_SECRET` — Random session signing string
   - `CLINIC_TODAY` — `2026-12-15`
   - `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` — Optional OpenAI-compatible LLM credentials
3. Run `schema.sql` on your PostgreSQL database, then start the server:
   ```bash
   npm run dev
   ```

---

## ⚠️ Known Limitations
- Cold-start latency of ~2–3 seconds may occur on the first request when the serverless PostgreSQL instance wakes from idle.
- Clinical triage is intentionally out of scope; emergency messages immediately direct patients to call `1122`.
