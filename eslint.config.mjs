import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/static-components': 'off',
      'react-hooks/immutability': 'off',
      '@typescript-eslint/no-unused-vars': 'warn',
      'no-empty': 'warn',
    },
  },
  {
    ignores: [
      'dist/**',
      '.cloudflare/**',
      '.next/**',
      '.open-next/**',
      '.wrangler/**',
      'test-results/**',
      'playwright-report/**',
      'public/sw.js',
      'postcss.config.mjs',
      'bundle-code.js',
    ],
  }
);
