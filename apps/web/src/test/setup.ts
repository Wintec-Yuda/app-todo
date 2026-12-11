import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { router } from './router';

vi.mock('next/navigation', () => ({ useRouter: () => router }));

beforeEach(() => {
  for (const fn of Object.values(router)) fn.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
