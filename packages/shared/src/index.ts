// Kode yang dipakai web dan mobile: skema Zod, warna tema, dan teks terjemahan.
import en from './i18n/en.json';
import id from './i18n/id.json';

export * from './colors';
export * from './validation';

/** Teks aplikasi. Rilis 1 hanya memakai `id`; pilihan bahasa dibuat di sesi 14. */
export const messages = { id, en } as const;
export type Locale = keyof typeof messages;
export const DEFAULT_LOCALE: Locale = 'id';
export type Messages = typeof id;
