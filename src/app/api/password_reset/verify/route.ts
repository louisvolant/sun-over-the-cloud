// src/app/api/password_reset/verify/route.ts
import { getResetToken } from '@/lib/data';
import { hashResetToken } from '@/lib/resetToken';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!token) {
    return Response.json({ success: false, error: 'Token is required' }, { status: 400 });
  }

  try {
    // Tokens are stored hashed: the incoming raw token is hashed before the
    // lookup, never compared against a stored plaintext value.
    const tokenDoc = await getResetToken(hashResetToken(token));

    if (!tokenDoc || tokenDoc.expires_at < Date.now()) {
      return Response.json({ success: false, error: 'Invalid or expired token' });
    }

    return Response.json({ success: true });
  } catch (err: unknown) {
    console.error('Error verifying reset token:', err);
    return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
