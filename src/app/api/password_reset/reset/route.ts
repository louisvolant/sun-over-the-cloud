// src/app/api/password_reset/reset/route.ts
import { deleteResetToken, getResetToken, updateUserPassword } from '@/lib/data';
import { hashPassword } from '@/lib/passwordUtils';
import { hashResetToken } from '@/lib/resetToken';
import { validatePasswordStrength } from '@/lib/passwordPolicy';
import { assertSameOrigin } from '@/lib/origin';

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  try {
    const { token, newpassword } = await request.json();

    if (!token || !newpassword) {
      return Response.json({ success: false, error: 'Token and new password are required' }, { status: 400 });
    }

    // Shared policy: a reset must not be usable to weaken an account below
    // the registration bar (this route previously accepted any length).
    const passwordError = validatePasswordStrength(newpassword);
    if (passwordError) {
      return Response.json({ success: false, error: passwordError }, { status: 400 });
    }

    // Tokens are stored hashed: the incoming raw token never hits the
    // database as-is.
    const tokenDoc = await getResetToken(hashResetToken(String(token)));

    if (!tokenDoc || tokenDoc.expires_at < Date.now()) {
      return Response.json({ success: false, error: 'Invalid or expired token' }, { status: 400 });
    }

    const hashedPassword = await hashPassword(newpassword);

    await updateUserPassword(tokenDoc.user_id, hashedPassword);
    // Single-use: the token is consumed on success.
    await deleteResetToken(tokenDoc._id);

    return Response.json({ success: true });
  } catch (err: unknown) {
    console.error('Error in password reset:', err);
    return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
