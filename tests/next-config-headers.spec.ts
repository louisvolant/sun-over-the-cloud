import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

test.describe('Cloudflare Static Assets Cache-Control Rules', () => {
  test('defines optimized Edge CDN cache headers in public/_headers without overriding API routes', () => {
    const headersPath = path.resolve(process.cwd(), 'public', '_headers');
    const source = fs.readFileSync(headersPath, 'utf8');

    // 1. Immutable hashed Vite chunks rule
    expect(source).toContain('/assets/*');
    expect(source).toContain('public, max-age=31536000, immutable');

    // 2. Metadata assets rule (manifest, robots, icons)
    expect(source).toContain('/manifest.json');
    expect(source).toContain('/robots.txt');
    expect(source).toContain('s-maxage=86400');

    // 3. API routes are never overridden by _headers
    expect(source).not.toContain('/api/*');
  });
});
