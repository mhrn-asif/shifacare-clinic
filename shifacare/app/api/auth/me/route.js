import { getUser } from '@/lib/auth';
import { json, clinicInfo } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getUser();
    return json({ user, clinic: clinicInfo() });
  } catch (e) {
    console.error(e);
    return json({ user: null, clinic: clinicInfo(), error: e.message });
  }
}
