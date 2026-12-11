import { vi } from 'vitest';

/** Router tiruan untuk next/navigation (dipasang di setup.ts); test memeriksa ke mana user dibawa. */
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};
