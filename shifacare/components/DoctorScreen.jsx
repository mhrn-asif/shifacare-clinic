'use client';
import { useCallback, useEffect, useState } from 'react';
import { Header } from './ui';
import AppointmentsTable from './AppointmentsTable';

export default function DoctorScreen({ user, clinic, onLogout }) {
  const [rows, setRows] = useState([]);
  const load = useCallback(async () => {
    const r = await fetch('/api/appointments?status=BOOKED', { cache: 'no-store' });
    if (r.ok) setRows((await r.json()).appointments);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  const byDate = rows.reduce((m, a) => ((m[a.date] ||= []).push(a), m), {});
  return (
    <>
      <Header user={user} clinic={clinic} onLogout={onLogout} />
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-pine-800">My schedule</h1>
          <p className="text-sm text-stone-500">Showing only {user.name}'s own booked appointments.</p>
        </div>
        {Object.keys(byDate).length === 0 && <div className="rounded-xl border border-dashed border-pine-200 bg-white p-8 text-center text-stone-500">No upcoming appointments.</div>}
        {Object.entries(byDate).map(([d, list]) => (
          <section key={d}>
            <h2 className="mb-2 font-display text-lg font-semibold">{list[0].longLabel}</h2>
            <AppointmentsTable rows={list} />
          </section>
        ))}
      </main>
    </>
  );
}
