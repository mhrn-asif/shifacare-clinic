'use client';
import { useCallback, useEffect, useState } from 'react';
import { Header, StatusPill } from './ui';
import ChatPanel from './ChatPanel';

const DOCTORS = [
  ['Dr. Nadia Rehman', 'General Physician', 'Mon–Fri · 10:00–13:00'],
  ['Dr. Kashif Mir', 'Dentist', 'Mon, Wed, Fri · 15:00–18:00'],
  ['Dr. Amna Farooq', 'Paediatrician (children)', 'Tue, Thu · 11:00–14:00'],
];

export default function PatientScreen({ user, clinic, onLogout }) {
  const [appts, setAppts] = useState([]);
  const [prefill, setPrefill] = useState('');
  const clearPrefill = useCallback(() => setPrefill(''), []);

  const load = useCallback(async () => {
    const r = await fetch('/api/appointments', { cache: 'no-store' });
    if (r.ok) setAppts((await r.json()).appointments);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  const booked = appts.filter((a) => a.status === 'BOOKED');
  const cancelled = appts.filter((a) => a.status === 'CANCELLED');

  return (
    <>
      <Header user={user} clinic={clinic} onLogout={onLogout} />
      <main className="mx-auto grid max-w-7xl gap-5 px-4 py-5 lg:grid-cols-[1fr_360px]">
        <ChatPanel onChanged={load} prefill={prefill} clearPrefill={clearPrefill} userName={user.name} />

        <aside className="space-y-5">
          <section className="rounded-2xl border border-pine-200 bg-white p-4 shadow-sm" aria-label="My Appointments">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">My Appointments</h2>
              <span className="flex items-center gap-1.5 text-xs text-stone-400"><span className="h-1.5 w-1.5 rounded-full bg-pine-500" />Live</span>
            </div>
            {booked.length === 0 ? (
              <p className="mt-3 rounded-lg bg-pine-50 p-3 text-sm text-stone-600">Nothing booked yet. Ask the assistant to book your first visit.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {booked.map((a) => (
                  <li key={a.id} className="rounded-xl border border-pine-100 bg-pine-50/50 p-3" data-testid="my-appointment">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">{a.doctorName}</div>
                        <div className="text-xs text-stone-500">{a.specialty}{a.forWhom ? ` · for ${a.forWhom}` : ''}</div>
                      </div>
                      <StatusPill status={a.status} />
                    </div>
                    <div className="mt-2 text-sm font-medium text-pine-900">{a.longLabel} · {a.time}</div>
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => setPrefill(`Reschedule my appointment with ${a.doctorName} on ${a.dateLabel} to `)}
                        className="rounded-md border border-pine-200 bg-white px-2.5 py-1 text-xs font-semibold text-pine-800 hover:border-pine-500">Reschedule</button>
                      <button onClick={() => setPrefill(`Cancel my appointment with ${a.doctorName} on ${a.dateLabel}`)}
                        className="rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-600 hover:border-red-300 hover:text-red-700">Cancel</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {cancelled.length > 0 && (
              <details className="mt-3 text-sm text-stone-500">
                <summary className="cursor-pointer">Cancelled ({cancelled.length})</summary>
                <ul className="mt-2 space-y-1">{cancelled.map((a) => <li key={a.id}>{a.doctorName} · {a.dateLabel} · {a.time}</li>)}</ul>
              </details>
            )}
          </section>

          <section className="rounded-2xl border border-pine-200 bg-white p-4 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Our doctors</h2>
            <ul className="mt-2 divide-y divide-pine-100 text-sm">
              {DOCTORS.map(([n, s, h]) => (
                <li key={n} className="py-2"><div className="font-medium">{n}</div><div className="text-stone-500">{s} · {h}</div></li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-stone-400">30-minute slots · closed Saturday &amp; Sunday</p>
          </section>
        </aside>
      </main>
    </>
  );
}
