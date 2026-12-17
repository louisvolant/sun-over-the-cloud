// src/app/api/auth/google/route.ts
import {
  buildGoogleAuthUrl,
  createOAuthTransaction,
  OAUTH_TX_COOKIE_NAME,
  OAUTH_TX_COOKIE_OPTIONS,
} from '@/lib/oauth';
import { formatSetCookieHeader } from '@/lib/requestContext';

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return Response.redirect(new URL('/?error=oauth_not_configured', request.url).toString(), 302);
  }

  // Bind this authorization attempt to the requesting browser: the callback
  // later rejects any flow whose echoed state was not started here (login
  // CSRF) and completes the token exchange with the PKCE verifier.
  const tx = createOAuthTransaction();
  const redirectUri = new URL('/api/auth/callback/google', request.url).toString();
  const location = buildGoogleAuthUrl({ clientId, redirectUri, tx });

  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      'Set-Cookie': formatSetCookieHeader(
        OAUTH_TX_COOKIE_NAME,
        encodeURIComponent(JSON.stringify(tx)),
        OAUTH_TX_COOKIE_OPTIONS
      ),
    },
  });
}
