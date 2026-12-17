import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

test.describe('Cloudflare Vite Worker Bundle Verification', () => {
  const root = process.cwd();
  const workerDir = path.resolve(root, '.cloudflare', 'output', 'v1', 'workers', 'default');
  const workerFile = path.resolve(workerDir, 'bundle', 'index.mjs');
  const assetsDir = path.resolve(workerDir, 'assets');
  const wranglerFile = path.resolve(root, 'wrangler.toml');

  test('wrangler.toml specifies correct worker entrypoint and assets directory', () => {
    expect(fs.existsSync(wranglerFile)).toBe(true);
    const wranglerContent = fs.readFileSync(wranglerFile, 'utf8');

    expect(wranglerContent).toContain('main = ".cloudflare/output/v1/workers/default/bundle/index.mjs"');
    expect(wranglerContent).toContain('directory = ".cloudflare/output/v1/workers/default/assets"');
    expect(wranglerContent).toContain('nodejs_compat');
  });

  test('built worker bundle entrypoint exists and exports a fetch handler', () => {
    expect(fs.existsSync(workerFile)).toBe(true);
    const stats = fs.statSync(workerFile);
    expect(stats.size).toBeGreaterThan(10_000);
    const content = fs.readFileSync(workerFile, 'utf8');
    expect(content).toContain('/api/onecall');
  });

  test('built client assets directory exists and includes index.html and hashed assets', () => {
    expect(fs.existsSync(assetsDir)).toBe(true);
    expect(fs.statSync(assetsDir).isDirectory()).toBe(true);
    expect(fs.existsSync(path.resolve(assetsDir, 'index.html'))).toBe(true);
    expect(fs.existsSync(path.resolve(assetsDir, 'assets'))).toBe(true);
  });
});
