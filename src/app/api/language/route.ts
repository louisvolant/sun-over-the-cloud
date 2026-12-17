// src/app/api/language/route.ts
import { getSessionUser } from '@/lib/session';
import { updateUserPreferredLanguage } from '@/lib/data';
import { assertSameOrigin } from '@/lib/origin';
import { isSupportedLanguage } from '@/lib/constants';

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const language = body?.language;

    if (!isSupportedLanguage(language)) {
      return Response.json({ error: 'Invalid language' }, { status: 400 });
    }

    await updateUserPreferredLanguage(sessionUser.id, language);
    return Response.json({ success: true, language });
  } catch (err: unknown) {
    console.error('Error updating preferred language:', err);
    return Response.json({ error: 'Failed to update preferred language' }, { status: 500 });
  }
}
