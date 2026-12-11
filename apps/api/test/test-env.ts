import { config } from 'dotenv';

export const TEST_DB_NAME = 'todo_test';
/** Redis untuk test memakai database nomor 1, terpisah dari development (nomor 0). */
export const TEST_REDIS_DB = 1;

/**
 * Test selalu memakai database terpisah, todo_test (docs/devops.md).
 * Urutan: TEST_DATABASE_URL kalau ada, kalau tidak DATABASE_URL dengan nama database diganti todo_test.
 * Redis juga dipisah: database nomor 1. Email dikirim ke Mailpit (MAILPIT_URL untuk membaca kotak email).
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

  const redis = new URL(process.env.TEST_REDIS_URL ?? process.env.REDIS_URL ?? 'redis://localhost:6379');
  redis.pathname = `/${TEST_REDIS_DB}`;
  process.env.REDIS_URL = redis.toString();

  process.env.NODE_ENV = 'test';
  process.env.SMTP_HOST ??= 'localhost';
  process.env.SMTP_PORT ??= '1025';
  process.env.MAIL_FROM ??= 'App Todo <no-reply@app-todo.local>';
  process.env.MAILPIT_URL ??= 'http://localhost:8025';
  process.env.WEB_ORIGIN ??= 'http://localhost:3001';
  // Nilai khusus test; tidak dipakai di luar test.
  process.env.JWT_SECRET ??= 'test-only-secret-that-is-at-least-32-chars-long';
}
