// src/lib/requestContext.ts
import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestCookieContext {
  cookieHeader: string;
  setCookieHeaders: string[];
}

const requestCookieStorage = new AsyncLocalStorage<RequestCookieContext>();

/**
 * Run an HTTP handler with an isolated cookie jar for reading request cookies
 * and collecting Set-Cookie headers to attach to the outgoing Response.
 */
export function runWithRequestCookies<T>(
  cookieHeader: string,
  fn: (ctx: RequestCookieContext) => T
): T {
  const ctx: RequestCookieContext = { cookieHeader, setCookieHeaders: [] };
  return requestCookieStorage.run(ctx, () => fn(ctx));
}

export function getRequestCookie(name: string): string | undefined {
  const ctx = requestCookieStorage.getStore();
  if (!ctx?.cookieHeader) return undefined;

  const pairs = ctx.cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key === name) {
      return pair.slice(eqIndex + 1).trim();
    }
  }
  return undefined;
}

export function queueSetCookieHeader(header: string): void {
  const ctx = requestCookieStorage.getStore();
  if (ctx) {
    ctx.setCookieHeaders.push(header);
  }
}

export function formatSetCookieHeader(
  name: string,
  value: string,
  options: {
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: 'lax' | 'strict' | 'none';
    path?: string;
    maxAge?: number;
    expires?: Date;
  } = {}
): string {
  const parts = [`${name}=${value}`];
  parts.push(`Path=${options.path ?? '/'}`);
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  if (options.sameSite) {
    const formatted =
      options.sameSite.charAt(0).toUpperCase() + options.sameSite.slice(1).toLowerCase();
    parts.push(`SameSite=${formatted}`);
  }
  return parts.join('; ');
}
