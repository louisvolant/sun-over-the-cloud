// src/app/api/language/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { updateUserPreferredLanguage } from '@/lib/data';
import { assertSameOrigin } from '@/lib/origin';
import { isSupportedLanguage } from '@/lib/constants';

export async function POST(request: NextRequest) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const language = body?.language;

    if (!isSupportedLanguage(language)) {
      return NextResponse.json({ error: 'Invalid language' }, { status: 400 });
    }

    await updateUserPreferredLanguage(sessionUser.id, language);
    return NextResponse.json({ success: true, language });
  } catch (err: unknown) {
    console.error('Error updating preferred language:', err);
    return NextResponse.json({ error: 'Failed to update preferred language' }, { status: 500 });
  }
}
