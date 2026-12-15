'use client';

export function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#175548" />
      <path d="M17 9h6v8h8v6h-8v8h-6v-8H9v-6h8z" fill="#fdf0d3" />
    </svg>
  );
}

export function Header({ user, clinic, onLogout }) {
  const role = { RECEPTION: 'Reception', PATIENT: 'Patient', DOCTOR: 'Doctor' }[user.role];
  return (
    <header className="sticky top-0 z-30 border-b border-pine-200/70 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <div className="font-display text-lg font-semibold leading-tight text-pine-800">ShifaCare Family Clinic</div>
            <div className="text-xs text-stone-500">Islamabad · AI Booking Assistant</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span data-testid="clinic-date" className="rounded-md bg-saffron-100 px-3 py-1.5 text-sm font-semibold text-saffron-800 ring-1 ring-saffron-400/50">
            Clinic date: {clinic.label}
          </span>
          <div className="text-right text-sm leading-tight">
            <div className="font-medium">{user.name}</div>
            <div className="text-xs text-stone-500">{role}</div>
          </div>
          <button onClick={onLogout} className="rounded-md border border-pine-200 px-3 py-1.5 text-sm font-medium text-pine-800 hover:bg-pine-50">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

export function StatusPill({ status }) {
  const map = {
    BOOKED: 'bg-pine-100 text-pine-800',
    CANCELLED: 'bg-stone-200 text-stone-600',
    CONFIRMED: 'bg-pine-100 text-pine-800',
    DECLINED: 'bg-stone-200 text-stone-600',
    FAILED: 'bg-red-100 text-red-800',
    SUPERSEDED: 'bg-stone-200 text-stone-600',
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${map[status] || 'bg-stone-100'}`}>{status}</span>;
}

/** Minimal **bold** / _italic_ / newline renderer (no HTML injection). */
export function Rich({ text }) {
  return text.split('\n').map((line, i) => (
    <p key={i} className="min-h-[1.1em] whitespace-pre-wrap">
      {line.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((s, j) =>
        s.startsWith('**') ? <strong key={j}>{s.slice(2, -2)}</strong>
        : /^_[^_]+_$/.test(s) ? <em key={j}>{s.slice(1, -1)}</em>
        : s
      )}
    </p>
  ));
}

export const fmtTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
