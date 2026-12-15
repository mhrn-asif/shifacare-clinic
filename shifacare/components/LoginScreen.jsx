'use client';
import { useState } from 'react';
import { Logo } from './ui';

const DEMO = [
  { group: 'Reception (admin)', items: [{ label: 'Reception', email: 'reception@shifacare.example' }] },
  {
    group: 'Patients',
    items: [
      { label: 'Bilal Hassan', email: 'bilal@shifacare.example' },
      { label: 'Usama Tariq', email: 'usama@shifacare.example' },
      { label: 'Rabia Anwar', email: 'rabia@shifacare.example' },
      { label: 'Hira Siddiqui', email: 'hira@shifacare.example' },
    ],
  },
  {
    group: 'Doctors',
    items: [
      { label: 'Dr. Nadia', email: 'nadia@shifacare.example' },
      { label: 'Dr. Kashif', email: 'kashif@shifacare.example' },
      { label: 'Dr. Amna', email: 'amna@shifacare.example' },
    ],
  },
];

export default function LoginScreen({ clinic, onLoggedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e, creds) {
    e?.preventDefault();
    const body = creds || { email, password };
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Login failed');
      onLoggedIn();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  const fill = (em) => { setEmail(em); setPassword('Demo123!'); setError(''); };

  return (
    <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 px-4 py-10 lg:grid-cols-[1fr_440px]">
      <section>
        <Logo size={52} />
        <h1 className="mt-5 font-display text-4xl font-semibold leading-tight text-pine-800 sm:text-5xl">
          Book your visit<br />in a sentence.
        </h1>
        <p className="mt-4 max-w-md text-lg text-stone-600">
          Tell the ShifaCare assistant what you need — in English or Roman Urdu. It checks real availability and asks you to confirm before anything changes.
        </p>
        <p className="mt-6 inline-block rounded-md bg-saffron-100 px-3 py-1.5 text-sm font-semibold text-saffron-800 ring-1 ring-saffron-400/50">
          Clinic date: {clinic.label}
        </p>
        <p className="mt-2 text-sm text-stone-500">ShifaCare Family Clinic, Islamabad · Mon–Fri · closed Saturday &amp; Sunday</p>
      </section>

      <section className="rounded-2xl border border-pine-200 bg-white p-6 shadow-sm">
        <h2 className="font-display text-xl font-semibold">Sign in</h2>
        <p className="mt-1 text-sm text-stone-500">Instant demo login — no signup, no OTP, no captcha.</p>

        <div className="mt-4 space-y-3">
          {DEMO.map((g) => (
            <div key={g.group}>
              <div className="mb-1.5 text-xs font-medium text-stone-500">{g.group}</div>
              <div className="flex flex-wrap gap-2">
                {g.items.map((it) => (
                  <button key={it.email} type="button" onClick={() => fill(it.email)} title="Fill demo login"
                    className={`rounded-full border px-3 py-1 text-sm font-medium transition ${email === it.email ? 'border-pine-700 bg-pine-700 text-white' : 'border-pine-200 bg-pine-50 text-pine-800 hover:border-pine-500'}`}>
                    {it.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block text-sm font-medium">Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 focus:border-pine-600" placeholder="bilal@shifacare.example" />
          </label>
          <label className="block text-sm font-medium">Password
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 focus:border-pine-600" placeholder="Demo123!" />
          </label>
          {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          <button disabled={busy} className="w-full rounded-lg bg-pine-700 py-2.5 font-semibold text-white hover:bg-pine-800 disabled:opacity-60">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-3 text-center text-xs text-stone-400">Password for every demo account: Demo123!</p>
      </section>
    </main>
  );
}
