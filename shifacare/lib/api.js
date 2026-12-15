import { NextResponse } from 'next/server';
import { getUser } from './auth';
import { getToday, shortDate, longDate } from './clinic';

export const json = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function requireUser(roles) {
  const user = await getUser();
  if (!user) return { error: json({ error: 'Please sign in.' }, 401) };
  if (roles && !roles.includes(user.role)) return { error: json({ error: 'You do not have access to this.' }, 403) };
  return { user };
}

export const clinicInfo = () => ({ today: getToday(), label: shortDate(getToday()), long: longDate(getToday()) });
