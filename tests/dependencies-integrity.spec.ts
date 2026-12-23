import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

test.describe('Package Dependencies Integrity', () => {
  const pkgPath = path.resolve(process.cwd(), 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

  test('ensures no duplicate packages between dependencies and devDependencies', () => {
    const deps = Object.keys(pkg.dependencies || {});
    const devDeps = Object.keys(pkg.devDependencies || {});

    const duplicates = deps.filter((dep) => devDeps.includes(dep));
    expect(duplicates).toEqual([]);
  });

  test('ensures Next.js and OpenNext packages are completely removed', () => {
    expect(pkg.dependencies.next).toBeUndefined();
    expect(pkg.dependencies['next-pwa']).toBeUndefined();
    expect(pkg.devDependencies['@opennextjs/cloudflare']).toBeUndefined();
    expect(pkg.devDependencies['eslint-config-next']).toBeUndefined();
  });

  test('ensures core Vite, Hono, React, and Cloudflare tools are at expected versions', () => {
    const semverGte = (version: string, targetMajor: number, targetMinor: number, targetPatch: number) => {
      const clean = version.replace(/^[^\d]*/, '');
      const [maj, min, pat] = clean.split('.').map((n) => parseInt(n, 10));
      if (maj > targetMajor) return true;
      if (maj === targetMajor && min > targetMinor) return true;
      return maj === targetMajor && min === targetMinor && pat >= targetPatch;
    };

    expect(semverGte(pkg.dependencies.hono, 4, 0, 0)).toBe(true);
    expect(semverGte(pkg.dependencies['react-router-dom'], 7, 0, 0)).toBe(true);
    expect(semverGte(pkg.dependencies.react, 19, 3, 1)).toBe(true);
    expect(semverGte(pkg.dependencies.tailwindcss, 4, 3, 5)).toBe(true);
    expect(semverGte(pkg.devDependencies.vite, 8, 0, 0)).toBe(true);
    expect(semverGte(pkg.devDependencies['@cloudflare/vite-plugin'], 2, 0, 0)).toBe(true);
    expect(semverGte(pkg.devDependencies.wrangler, 4, 158, 0)).toBe(true);
    expect(semverGte(pkg.devDependencies['@playwright/test'], 1, 65, 0)).toBe(true);
  });
});
