import { test, expect } from '@playwright/test';
import {
  createUser,
  findUserByEmail,
  findUserById,
  updateUserPreferredLanguage,
} from '@/lib/data';
import { setTestEnv, AppEnv, D1Database, D1PreparedStatement, D1Result, KVNamespace } from '@/lib/cloudflare';
import { POST as languageRoute } from '@/app/api/language/route';
import { POST as loginRoute } from '@/app/api/login/route';
import { hashPassword } from '@/lib/passwordUtils';
import { NextRequest } from 'next/server';

interface StoredUser {
  id: string;
  username: string;
  email: string;
  hashed_password: string;
  created_at: number;
  last_login_at: number | null;
  preferred_language: string | null;
}

function createMockD1(options: { simulateUnmigratedLanguage?: boolean } = {}) {
  const users = new Map<string, StoredUser>();
  const unmigratedLang = options.simulateUnmigratedLanguage ?? false;

  const db: D1Database = {
    prepare(query: string): D1PreparedStatement {
      let boundValues: unknown[] = [];

      const stmt: D1PreparedStatement = {
        bind(...values: unknown[]) {
          boundValues = values;
          return stmt;
        },
        async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
          if (query.includes('INSERT INTO users')) {
            if (query.includes('preferred_language')) {
              if (unmigratedLang) {
                throw new Error('no such column: preferred_language');
              }
              const [id, username, email, hashedPassword, createdAt, lastLoginAt, preferredLanguage] =
                boundValues as [string, string, string, string, number, number, string | null];
              users.set(id, {
                id,
                username,
                email,
                hashed_password: hashedPassword,
                created_at: createdAt,
                last_login_at: lastLoginAt,
                preferred_language: preferredLanguage,
              });
              return { success: true, meta: { changes: 1 } };
            }
            const [id, username, email, hashedPassword, createdAt, lastLoginAt] = boundValues as [
              string,
              string,
              string,
              string,
              number,
              number,
            ];
            users.set(id, {
              id,
              username,
              email,
              hashed_password: hashedPassword,
              created_at: createdAt,
              last_login_at: lastLoginAt,
              preferred_language: null,
            });
            return { success: true, meta: { changes: 1 } };
          }

          if (query.includes('UPDATE users SET preferred_language')) {
            if (unmigratedLang) {
              throw new Error('no such column: preferred_language');
            }
            const [lang, id] = boundValues as [string, string];
            const user = users.get(id);
            if (!user) return { success: true, meta: { changes: 0 } };
            user.preferred_language = lang;
            return { success: true, meta: { changes: 1 } };
          }

          if (query.includes('UPDATE users SET last_login_at')) {
            const [ts, id] = boundValues as [number, string];
            const user = users.get(id);
            if (!user) return { success: true, meta: { changes: 0 } };
            user.last_login_at = ts;
            return { success: true, meta: { changes: 1 } };
          }

          return { success: true, meta: { changes: 0 } };
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          if (query.includes('preferred_language') && unmigratedLang) {
            throw new Error('no such column: preferred_language');
          }
          if (query.includes('WHERE email =')) {
            const email = String(boundValues[0] || '').toLowerCase();
            for (const u of users.values()) {
              if (u.email.toLowerCase() === email) {
                return {
                  _id: u.id,
                  username: u.username,
                  email: u.email,
                  hashed_password: u.hashed_password,
                  created_at: u.created_at,
                  last_login_at: u.last_login_at,
                  ...(unmigratedLang ? {} : { preferred_language: u.preferred_language }),
                } as unknown as T;
              }
            }
            return null;
          }
          if (query.includes('WHERE id =')) {
            const id = String(boundValues[0] || '');
            const u = users.get(id);
            if (!u) return null;
            return {
              _id: u.id,
              username: u.username,
              email: u.email,
              hashed_password: u.hashed_password,
              created_at: u.created_at,
              last_login_at: u.last_login_at,
              ...(unmigratedLang ? {} : { preferred_language: u.preferred_language }),
            } as unknown as T;
          }
          return null;
        },
        async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
          return { success: true, results: [] };
        },
      };
      return stmt;
    },
    async batch() {
      return [];
    },
    async exec() {
      return { success: true };
    },
  };

  return { db, users };
}

function setupMockEnv(db: D1Database) {
  setTestEnv({
    DB: db,
    CACHE: {
      get: async () => null,
      put: async () => {},
      delete: async () => {},
    } as unknown as KVNamespace,
  } as unknown as AppEnv);
}

test.describe('Language persistence (D1 account + IndexedDB)', () => {
  test.afterEach(() => {
    setTestEnv(null);
  });

  test('D1 helpers, /api/login, and /api/language persist and return preferred_language', async () => {
    const { db } = createMockD1();
    setupMockEnv(db);
    process.env.SESSION_COOKIE_KEY = 'test-session-secret-key-for-playwright';

    const hashedPassword = await hashPassword('StrongPass123!');
    const created = await createUser({
      username: 'languser1',
      email: 'languser1@example.com',
      hashedPassword,
    });
    expect(created.preferred_language).toBeNull();

    // Unauthenticated request to /api/language is rejected with 401
    const unauthReq = new NextRequest('http://localhost:3000/api/language', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
      body: JSON.stringify({ language: 'fr' }),
    });
    const unauthRes = await languageRoute(unauthReq);
    expect(unauthRes.status).toBe(401);

    // Update preferred_language in D1 via helper
    const updated = await updateUserPreferredLanguage(created._id, 'fr');
    expect(updated).toBe(true);

    const fetched = await findUserById(created._id);
    expect(fetched?.preferred_language).toBe('fr');

    // /api/login returns preferredLanguage
    const loginReq = new NextRequest('http://localhost:3000/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
      body: JSON.stringify({ username: 'languser1@example.com', password: 'StrongPass123!' }),
    });
    const loginRes = await loginRoute(loginReq);
    expect(loginRes.status).toBe(200);
    const loginJson = await loginRes.json();
    expect(loginJson.success).toBe(true);
    expect(loginJson.preferredLanguage).toBe('fr');
  });

  test('handles unmigrated D1 schema without preferred_language gracefully', async () => {
    const { db } = createMockD1({ simulateUnmigratedLanguage: true });
    setupMockEnv(db);

    const hashedPassword = await hashPassword('StrongPass123!');
    const created = await createUser({
      username: 'legacyuser',
      email: 'legacy@example.com',
      hashedPassword,
    });
    expect(created.preferred_language).toBeNull();

    const found = await findUserByEmail('legacy@example.com');
    expect(found?.preferred_language).toBeNull();

    const updated = await updateUserPreferredLanguage(created._id, 'es');
    expect(updated).toBe(false);
  });

  test('fresh browser with default language overwrites it with account preset on login and saves to IndexedDB', async ({
    page,
  }) => {
    await page.route('**/sw.js', (route) => route.abort());
    await page.route('**/api/**', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === '/api/check-auth') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ isAuthenticated: true, preferredLanguage: 'fr' }),
        });
      }
      if (pathname === '/api/favorites' || pathname === '/api/cached-favorites') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });

    await page.goto('/');

    // Untouched default 'en' must be overwritten by the account's 'fr' preset
    await expect(page.locator('select[aria-label]').first()).toHaveValue('fr');
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('language')))
      .toBe('fr');

    // IndexedDB preferences_cache store should also contain 'fr' with isExplicit: true
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<string | null>((resolve) => {
              const req = window.indexedDB.open('sun_over_the_cloud_pwa_db', 2);
              req.onsuccess = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains('preferences_cache')) {
                  resolve(null);
                  return;
                }
                const tx = db.transaction('preferences_cache', 'readonly');
                const getReq = tx.objectStore('preferences_cache').get('language_preference');
                getReq.onsuccess = () =>
                  resolve(getReq.result ? `${getReq.result.language}:${getReq.result.isExplicit}` : null);
                getReq.onerror = () => resolve(null);
              };
              req.onerror = () => resolve(null);
            })
        )
      )
      .toBe('fr:true');
  });

  test('explicit local language choice is preserved instead of overwritten by account preset', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('language', 'es');
    });

    await page.route('**/sw.js', (route) => route.abort());
    await page.route('**/api/**', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === '/api/check-auth') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ isAuthenticated: true, preferredLanguage: 'fr' }),
        });
      }
      if (pathname === '/api/favorites' || pathname === '/api/cached-favorites') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });

    await page.goto('/');

    // Explicit local 'es' stays 'es' even though account preset is 'fr'
    await expect(page.locator('select[aria-label]').first()).toHaveValue('es');
  });

  test('changing language while authenticated persists to /api/language and IndexedDB', async ({
    page,
  }) => {
    let postedLanguage: string | null = null;

    await page.route('**/sw.js', (route) => route.abort());
    await page.route('**/api/**', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === '/api/check-auth') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ isAuthenticated: true, preferredLanguage: 'en' }),
        });
      }
      if (pathname === '/api/language') {
        const body = route.request().postDataJSON() as { language?: string };
        postedLanguage = body?.language ?? null;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, language: postedLanguage }),
        });
      }
      if (pathname === '/api/favorites' || pathname === '/api/cached-favorites') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });

    await page.goto('/');

    const select = page.locator('select[aria-label]').first();
    await select.selectOption('es');

    await expect.poll(() => postedLanguage).toBe('es');
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('language')))
      .toBe('es');
  });
});
