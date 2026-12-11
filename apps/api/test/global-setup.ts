import { execFileSync } from 'node:child_process';
import { loadTestEnv } from './test-env.js';

/** Sekali sebelum semua test: jalankan migrasi ke database todo_test. */
export default function setup(): void {
  loadTestEnv();
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: process.env,
  });
}
