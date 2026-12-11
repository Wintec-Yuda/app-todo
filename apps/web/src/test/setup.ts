import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { router } from './router';
import { sockets } from './socket';

vi.mock('next/navigation', () => ({ useRouter: () => router }));
// Layar tugas membuka koneksi realtime; di test diganti FakeSocket (src/test/socket.ts).
vi.mock('socket.io-client', async () => ({ io: (await import('./socket')).fakeIo }));

beforeEach(() => {
  for (const fn of Object.values(router)) fn.mockClear();
  sockets.length = 0;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
