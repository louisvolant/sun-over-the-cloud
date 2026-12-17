// src/app/api/logout/route.ts
import { clearSession } from '@/lib/session';
import { assertSameOrigin } from '@/lib/origin';

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  try {
    await clearSession();
    return Response.json({ success: true });
  } catch (err: unknown) {
    console.error('Logout error:', err);
    return Response.json({ error: 'Logout failed' }, { status: 500 });
  }
}
