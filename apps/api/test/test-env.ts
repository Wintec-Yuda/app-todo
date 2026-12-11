import { config } from 'dotenv';

export const TEST_DB_NAME = 'todo_test';

/**
 * Test selalu memakai database terpisah, todo_test (docs/devops.md).
 * Urutan: TEST_DATABASE_URL kalau ada, kalau tidak DATABASE_URL dengan nama database diganti todo_test.
 */
export function loadTestEnv(): void {
  config({ path: '../../.env', quiet: true });

  const base = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!base) {
    throw new Error('DATABASE_URL atau TEST_DATABASE_URL wajib diisi untuk test');
  }
  const url = new URL(base);
  url.pathname = `/${TEST_DB_NAME}`;
  process.env.DATABASE_URL = url.toString();

  process.env.NODE_ENV = 'test';
  process.env.WEB_ORIGIN ??= 'http://localhost:3001';
  // Nilai khusus test; tidak dipakai di luar test.
  process.env.JWT_SECRET ??= 'test-only-secret-that-is-at-least-32-chars-long';
}
