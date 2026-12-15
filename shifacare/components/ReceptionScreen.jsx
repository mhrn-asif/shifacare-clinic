'use client';
import { useCallback, useEffect, useState } from 'react';
import { Header, fmtTime } from './ui';
import AppointmentsTable from './AppointmentsTable';

const ACTION_STYLE = { BOOKED: 'bg-pine-100 text-pine-800', RESCHEDULED: 'bg-saffron-100 text-saffron-800', CANCELLED: 'bg-stone-200 text-stone-700' };

export default function ReceptionScreen({ user, clinic, onLogout }) {
  const [tab, setTab] = useState('appointments');
  const [rows, setRows] = useState([]);
  const [history, setHistory] = useState([]);
  const [doctor, setDoctor] = useState('');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (doctor) qs.set('doctor', doctor);
    if (date) qs.set('date', date);
    if (status) qs.set('status', status);
    const [a, h] = await Promise.all([
      fetch(`/api/appointments?${qs}`, { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/reception/history', { cache: 'no-store' }).then((r) => r.json()),
    ]);
    setRows(a.appointments || []); setHistory(h.history || []);
  }, [doctor, date, status]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  async function reset() {
    if (!window.confirm('Reset demo data? This deletes all appointments, change history and chats, and restores the 3 seeded appointments.')) return;
    setBusy(true);
    await fetch('/api/reception/reset', { method: 'POST' });
    setBusy(false); load();
  }
  async function cancel(a) {
    if (!window.confirm(`Cancel ${a.patientName}'s appointment with ${a.doctorName} on ${a.dateLabel} at ${a.time}?`)) return;
    await fetch('/api/reception/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appointmentId: a.id }) });
    load();
  }

  const booked = rows.filter((r) => r.status === 'BOOKED').length;
  const sel = 'rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-pine-600';

  return (
    <>
      <Header user={user} clinic={clinic} onLogout={onLogout} />
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-pine-800">Reception desk</h1>
            <p className="text-sm text-stone-500">{booked} booked in this view · {history.length} logged changes</p>
          </div>
          <button onClick={reset} disabled={busy} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
            {busy ? 'Resetting…' : 'Reset Demo Data'}
          </button>
        </div>

        <div role="tablist" className="flex gap-1 border-b border-pine-200">
          {[['appointments', 'Appointments'], ['history', 'Change History']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? 'border-pine-700 text-pine-800' : 'border-transparent text-stone-500 hover:text-pine-800'}`}>{l}</button>
          ))}
        </div>

        {tab === 'appointments' ? (
          <>
            <div className="flex flex-wrap gap-3">
              <label className="text-sm font-medium">Doctor<br />
                <select value={doctor} onChange={(e) => setDoctor(e.target.value)} className={sel}>
                  <option value="">All doctors</option>
                  <option value="nadia">Dr. Nadia Rehman</option>
                  <option value="kashif">Dr. Kashif Mir</option>
                  <option value="amna">Dr. Amna Farooq</option>
                </select>
              </label>
              <label className="text-sm font-medium">Date<br />
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={sel} />
              </label>
              <label className="text-sm font-medium">Status<br />
                <select value={status} onChange={(e) => setStatus(e.target.value)} className={sel}>
                  <option value="">All</option><option value="BOOKED">Booked</option><option value="CANCELLED">Cancelled</option>
                </select>
              </label>
              {(doctor || date || status) && (
                <button onClick={() => { setDoctor(''); setDate(''); setStatus(''); }} className="self-end rounded-lg border border-pine-200 px-3 py-2 text-sm font-medium text-pine-800 hover:bg-white">Clear filters</button>
              )}
            </div>
            <AppointmentsTable rows={rows} onCancel={cancel} />
          </>
        ) : (
          <section aria-label="Change history">
            {history.length === 0 ? (
              <div className="rounded-xl border border-dashed border-pine-200 bg-white p-8 text-center text-stone-500">No changes yet. Bookings, reschedules and cancellations will appear here.</div>
            ) : (
              <ul className="divide-y divide-pine-100 overflow-hidden rounded-xl border border-pine-200 bg-white" data-testid="change-history">
                {history.map((h) => (
                  <li key={h.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                    <span className={`mt-0.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ACTION_STYLE[h.action] || 'bg-stone-100'}`}>{h.action}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{h.summary}</div>
                      <div className="text-xs text-stone-500">Patient: {h.patientName} · Doctor: {h.doctorName} · Appointment #{h.appointmentId}</div>
                    </div>
                    <time className="text-xs text-stone-400">{fmtTime(h.createdAt)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>
    </>
  );
}
