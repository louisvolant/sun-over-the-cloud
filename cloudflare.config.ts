import type { CloudflareConfig } from '@cloudflare/vite-plugin';

export default {
  worker: {
    name: 'sun-over-the-cloud',
    entrypoint: './src/worker.ts',
    compatibilityDate: '2026-10-12',
    compatibilityFlags: ['nodejs_compat'],
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*', '/sitemap.xml'],
    },
    env: {
      DB: {
        type: 'd1',
        name: 'sunoverthecloud-d1',
        id: '40b6a08a-c0d7-4391-9059-bd5c6f3eba7c',
      },
      CACHE: {
        type: 'kv',
        id: '5243891e5cfe4ee782888942e75c9959',
      },
    },
  },
} satisfies CloudflareConfig;
