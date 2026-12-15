// src/app/api/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { findUserByEmail, findUserByUsername, updateUserLastLoginAt } from '@/lib/data';
import { verifyPassword } from '@/lib/passwordUtils';
import { setSessionUser } from '@/lib/session';
import { assertSameOrigin } from '@/lib/origin';
import { isSupportedLanguage } from '@/lib/constants';

export async function POST(request: NextRequest) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  try {
    const { username, password } = await request.json();
    if (!username || !password) {
      return NextResponse.json({ success: false, error: 'Username and password are required' }, { status: 400 });
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username);
    const user = isEmail ? await findUserByEmail(username) : await findUserByUsername(username);

    if (!user || !(await verifyPassword(password, user.hashed_password))) {
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 });
    }

    try {
      await updateUserLastLoginAt(user._id);
    } catch (err) {
      console.warn('Failed to update last_login_at on password login:', err);
    }

    await setSessionUser({
      id: user._id,
      username: user.username,
    });

    const preferredLanguage = isSupportedLanguage(user.preferred_language)
      ? user.preferred_language
      : null;

    return NextResponse.json({ success: true, preferredLanguage });
  } catch (err: unknown) {
    console.error('Login error:', err);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
