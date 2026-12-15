// src/app/api/check-auth/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, setSessionUser } from '@/lib/session';
import { findUserById } from '@/lib/data';
import { assertSameOrigin } from '@/lib/origin';
import { isSupportedLanguage, SupportedLanguage } from '@/lib/constants';

export async function POST(request: NextRequest) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const user = await getSessionUser();
  let preferredLanguage: SupportedLanguage | null = null;

  if (user) {
    // Sliding session: refresh session expiration on app launch / active check
    await setSessionUser(user);
    try {
      const dbUser = await findUserById(user.id);
      if (dbUser && isSupportedLanguage(dbUser.preferred_language)) {
        preferredLanguage = dbUser.preferred_language;
      }
    } catch (err) {
      console.warn('Failed to fetch preferred_language during check-auth:', err);
    }
  }
  return NextResponse.json({ isAuthenticated: !!user, preferredLanguage });
}
