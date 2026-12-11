import { DEFAULT_LOCALE, messages } from '@app-todo/shared';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

/**
 * Teks dari packages/shared/src/i18n (sama dengan web). Rilis 1 memakai bahasa tetap `id`;
 * pilihan bahasa dan expo-localization ditambahkan di sesi 14.
 *
 * Teks bersama memakai `{nama}` (format next-intl di web), jadi i18next diatur memakai kurung tunggal.
 */
export const i18n = i18next.createInstance();

void i18n.use(initReactI18next).init({
  lng: DEFAULT_LOCALE,
  fallbackLng: DEFAULT_LOCALE,
  resources: {
    id: { translation: messages.id },
    en: { translation: messages.en },
  },
  interpolation: { prefix: '{', suffix: '}', escapeValue: false },
  returnNull: false,
  initAsync: false,
});
