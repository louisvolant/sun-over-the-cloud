// src/worker.ts
import { Hono } from 'hono';
import { AppEnv, runWithEnv } from '@/lib/cloudflare';
import { runWithRequestCookies } from '@/lib/requestContext';

import { GET as getOnecall } from '@/app/api/onecall/route';
import { GET as getForecast } from '@/app/api/forecast/route';
import { GET as getSearch } from '@/app/api/search/route';
import { GET as getMonthSummary } from '@/app/api/onecallmonthsummary/route';
import { GET as getFavorites } from '@/app/api/favorites/route';
import { GET as getCachedFavorites } from '@/app/api/cached-favorites/route';
import { POST as postAddFavorite } from '@/app/api/add-favorite/route';
import { POST as postRemoveFavorite } from '@/app/api/remove-favorite/route';
import { POST as postReorderFavorites } from '@/app/api/reorder-favorites/route';
import { POST as postLogin } from '@/app/api/login/route';
import { POST as postLogout } from '@/app/api/logout/route';
import { POST as postRegister } from '@/app/api/register/route';
import { POST as postCheckAuth } from '@/app/api/check-auth/route';
import { POST as postChangePassword } from '@/app/api/changepassword/route';
import { POST as postDeleteAccount } from '@/app/api/delete_my_account/route';
import { POST as postLanguage } from '@/app/api/language/route';
import { POST as postPasswordResetRequest } from '@/app/api/password_reset/request/route';
import { POST as postPasswordReset } from '@/app/api/password_reset/reset/route';
import { GET as getPasswordResetVerify } from '@/app/api/password_reset/verify/route';
import { GET as getGoogleAuth } from '@/app/api/auth/google/route';
import { GET as getGoogleCallback } from '@/app/api/auth/callback/google/route';
import { GET as getCronScheduler } from '@/app/api/cron/scheduler/route';

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface WorkerEnv extends AppEnv {
  ASSETS?: AssetsFetcher;
  [key: string]: unknown;
}

const SITEMAP_URLS = [
  { loc: 'https://sunoverthe.cloud', changefreq: 'daily', priority: '1.0' },
  { loc: 'https://sunoverthe.cloud/search', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://sunoverthe.cloud/register', changefreq: 'monthly', priority: '0.5' },
  { loc: 'https://sunoverthe.cloud/privacy', changefreq: 'monthly', priority: '0.3' },
  { loc: 'https://sunoverthe.cloud/terms', changefreq: 'monthly', priority: '0.3' },
];

const app = new Hono<{ Bindings: WorkerEnv }>();

// Sync string Worker bindings/secrets into process.env and bind D1/KV + cookie jar per request.
app.use('/api/*', async (c, next) => {
  for (const [key, value] of Object.entries(c.env)) {
    if (typeof value === 'string' && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  return runWithEnv(c.env, () =>
    runWithRequestCookies(c.req.header('cookie') || '', async (cookieCtx) => {
      await next();
      if (cookieCtx.setCookieHeaders.length > 0 && c.res) {
        const headers = new Headers(c.res.headers);
        for (const cookieHeader of cookieCtx.setCookieHeaders) {
          headers.append('Set-Cookie', cookieHeader);
        }
        c.res = new Response(c.res.body, {
          status: c.res.status,
          statusText: c.res.statusText,
          headers,
        });
      }
    })
  );
});

app.get('/api/onecall', (c) => getOnecall(c.req.raw));
app.get('/api/forecast', (c) => getForecast(c.req.raw));
app.get('/api/search', (c) => getSearch(c.req.raw));
app.get('/api/onecallmonthsummary', (c) => getMonthSummary(c.req.raw));
app.get('/api/favorites', () => getFavorites());
app.get('/api/cached-favorites', () => getCachedFavorites());
app.post('/api/add-favorite', (c) => postAddFavorite(c.req.raw));
app.post('/api/remove-favorite', (c) => postRemoveFavorite(c.req.raw));
app.post('/api/reorder-favorites', (c) => postReorderFavorites(c.req.raw));
app.post('/api/login', (c) => postLogin(c.req.raw));
app.post('/api/logout', (c) => postLogout(c.req.raw));
app.post('/api/register', (c) => postRegister(c.req.raw));
app.post('/api/check-auth', (c) => postCheckAuth(c.req.raw));
app.post('/api/changepassword', (c) => postChangePassword(c.req.raw));
app.post('/api/delete_my_account', (c) => postDeleteAccount(c.req.raw));
app.post('/api/language', (c) => postLanguage(c.req.raw));
app.post('/api/password_reset/request', (c) => postPasswordResetRequest(c.req.raw));
app.post('/api/password_reset/reset', (c) => postPasswordReset(c.req.raw));
app.get('/api/password_reset/verify', (c) => getPasswordResetVerify(c.req.raw));
app.get('/api/auth/google', (c) => getGoogleAuth(c.req.raw));
app.get('/api/auth/callback/google', (c) => getGoogleCallback(c.req.raw));
app.get('/api/cron/scheduler', (c) => getCronScheduler(c.req.raw));

app.get('/sitemap.xml', () => {
  const lastmod = new Date().toISOString();
  const entries = SITEMAP_URLS.map(
    (u) =>
      `<url><loc>${u.loc}</loc><lastmod>${lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
  ).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400',
    },
  });
});

app.all('*', async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Not Found', 404);
});

export default app;
