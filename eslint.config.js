// Kiểm tra mã: bắt lỗi hay gặp (biến chưa khai báo, biến thừa, so sánh sai). Chạy: npm run lint
import js from '@eslint/js';

const browser = Object.fromEntries([
  'window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'console',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'queueMicrotask', 'structuredClone',
  'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader', 'FormData', 'Image', 'HTMLElement', 'Event', 'CustomEvent',
  'DOMParser', 'TextDecoder', 'TextEncoder', 'DecompressionStream', 'CompressionStream', 'Response', 'Request', 'Headers',
  'Intl', 'crypto', 'caches', 'self', 'clients', 'alert', 'confirm', 'getComputedStyle', 'matchMedia', 'AbortController'
].map(k => [k, 'readonly']));
const node = Object.fromEntries(['process', 'Buffer', 'globalThis', 'console', 'setTimeout', 'clearTimeout', 'URL', 'Blob', 'File', 'TextDecoder', 'TextEncoder', 'structuredClone'].map(k => [k, 'readonly']));

export default [
  { ignores: ['**/node_modules/**', 'test-results/**', 'playwright-report/**', 'apps-script/**'] },
  js.configs.recommended,
  {
    files: ['js/**/*.js', 'sw.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: browser },
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      eqeqeq: ['error', 'smart']
    }
  },
  { files: ['sw.js'], languageOptions: { sourceType: 'script' } },
  {
    files: ['server/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...node, fetch: 'readonly', URLSearchParams: 'readonly' } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }], 'no-empty': ['error', { allowEmptyCatch: true }], eqeqeq: ['error', 'smart'] }
  },
  {
    files: ['tests/**/*.js', '*.config.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...browser, ...node } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }], 'no-empty': ['error', { allowEmptyCatch: true }] }
  }
];
