'use client';
import { useCallback, useEffect, useState } from 'react';
import LoginScreen from '@/components/LoginScreen';
import PatientScreen from '@/components/PatientScreen';
import ReceptionScreen from '@/components/ReceptionScreen';
import DoctorScreen from '@/components/DoctorScreen';

const FALLBACK_CLINIC = { today: '2026-12-15', label: 'Tue 15 Dec 2026' };

export default function Home() {
  const [state, setState] = useState({ loading: true, user: null, clinic: FALLBACK_CLINIC, error: '' });

  const refresh = useCallback(async () => {
    try {
      const d = await (await fetch('/api/auth/me', { cache: 'no-store' })).json();
      setState({ loading: false, user: d.user, clinic: d.clinic || FALLBACK_CLINIC, error: d.error || '' });
    } catch {
      setState((s) => ({ ...s, loading: false, error: 'Cannot reach the server.' }));
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); refresh(); };

  if (state.loading) return <div className="grid min-h-screen place-items-center text-stone-500">Loading ShifaCare…</div>;
  const { user, clinic } = state;
  if (!user) {
    return (
      <>
        {state.error && <div role="alert" className="bg-red-50 px-4 py-2 text-center text-sm text-red-800">Database problem: {state.error}. Check DATABASE_URL, then visit /api/health.</div>}
        <LoginScreen clinic={clinic} onLoggedIn={refresh} />
      </>
    );
  }
  const props = { user, clinic, onLogout: logout };
  if (user.role === 'RECEPTION') return <ReceptionScreen {...props} />;
  if (user.role === 'DOCTOR') return <DoctorScreen {...props} />;
  return <PatientScreen {...props} />;
}
