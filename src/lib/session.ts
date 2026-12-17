// src/lib/session.ts
import crypto from 'crypto';
import {
  formatSetCookieHeader,
  getRequestCookie,
  queueSetCookieHeader,
} from './requestContext';

const COOKIE_NAME = 'session';
export const SESSION_DURATION_DAYS = 30;
export const SESSION_DURATION_SEC = SESSION_DURATION_DAYS * 24 * 60 * 60; // 30 days = 2,592,000s
export const SESSION_DURATION_MS = SESSION_DURATION_SEC * 1000;
export const REFRESH_THRESHOLD_MS = 24 * 60 * 60 * 1000; // Auto-refresh if active and > 1 day elapsed

export interface SessionUser {
  id: string;
  username: string;
}

export interface SessionPayload {
  user: SessionUser;
  exp: number;
}

// Dev/test-only signing secret, generated once per process so a
// non-production server never signs sessions with a predictable value.
let ephemeralDevSecret: string | null = null;

/**
 * Retrieve secret key dynamically from environment.
 * Evaluated on each invocation to ensure runtime secrets (e.g. Cloudflare Workers bindings)
 * are always current.
 *
 * Security: a missing SESSION_COOKIE_KEY used to silently fall back to a
 * hardcoded default, letting anyone who reads the source forge a valid session
 * cookie for any user id. The route now fails closed in production — sessions
 * can neither be signed nor verified until the key is configured — while
 * development and tests keep working with a random per-process secret.
 */
export function getSessionSecret(): string {
  const secret = process.env.SESSION_COOKIE_KEY;
  if (secret) return secret;

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'SESSION_COOKIE_KEY is not configured: refusing to sign or verify sessions with a fallback secret'
    );
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('base64url');
  }
  return ephemeralDevSecret;
}

/**
 * Sign a payload string with HMAC-SHA256.
 */
export function signPayload(payloadStr: string): string {
  const hmac = crypto.createHmac('sha256', getSessionSecret());
  const signature = hmac.update(payloadStr).digest('base64url');
  return `${payloadStr}.${signature}`;
}

/**
 * Verify and extract payload from signed token.
 */
export function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadStr, signature] = parts;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(payloadStr).digest('base64url');
  if (signature.length !== expectedSig.length) return null;

  try {
    const isMatch = crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
    if (!isMatch) return null;

    const jsonStr = Buffer.from(payloadStr, 'base64url').toString('utf8');
    const data = JSON.parse(jsonStr) as SessionPayload;
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Retrieve the current authenticated user from request cookies.
 * If the session is valid and older than REFRESH_THRESHOLD_MS (1 day),
 * it automatically refreshes the session cookie for another 30 days (rolling session).
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const sessionCookie = getRequestCookie(COOKIE_NAME);
    if (!sessionCookie) return null;

    // Decode URL-encoded cookie if necessary
    const decodedValue = decodeURIComponent(sessionCookie);

    // 1. Try verifying our signed token
    const tokenData = verifyToken(decodedValue);
    if (tokenData && tokenData.user) {
      // Rolling session: extend cookie if more than REFRESH_THRESHOLD_MS has elapsed
      if (tokenData.exp && tokenData.exp - Date.now() < SESSION_DURATION_MS - REFRESH_THRESHOLD_MS) {
        try {
          await setSessionUser(tokenData.user);
        } catch {
          // Ignore cookie write failure in read-only contexts
        }
      }
      return tokenData.user;
    }

    return null;
  } catch (err) {
    console.error('Error in getSessionUser:', err);
    return null;
  }
}

/**
 * Set or refresh the session cookie for a logged-in user with a 30-day lifetime.
 */
export async function setSessionUser(user: SessionUser): Promise<void> {
  const payload: SessionPayload = {
    user: {
      id: user.id.toString(),
      username: user.username,
    },
    exp: Date.now() + SESSION_DURATION_MS,
  };

  const payloadStr = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signedToken = signPayload(payloadStr);

  queueSetCookieHeader(
    formatSetCookieHeader(COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_DURATION_SEC,
    })
  );
}

/**
 * Clear the session cookie on logout.
 */
export async function clearSession(): Promise<void> {
  queueSetCookieHeader(
    formatSetCookieHeader(COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    })
  );
}
