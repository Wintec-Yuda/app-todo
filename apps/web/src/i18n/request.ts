import { DEFAULT_LOCALE, messages } from '@app-todo/shared';
import { getRequestConfig } from 'next-intl/server';

// Rilis 1 hanya bahasa Indonesia. Sesi 14 memilih bahasa dari pilihan user atau bahasa browser,
// tanpa awalan bahasa di URL (docs/ui-ux.md).
export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  messages: messages[DEFAULT_LOCALE],
}));
