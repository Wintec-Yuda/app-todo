import type { Lang } from '../common/language.js';

export const MAIL_QUEUE = 'mail';

/** Pekerjaan di antrean email: kode verifikasi email atau kode reset password. */
export interface MailJob {
  type: 'verify-email' | 'reset-password';
  to: string;
  code: string;
  lang: Lang;
}

/** Dicoba 1 kali + 3 kali ulang (docs/auth.md), dengan jeda yang makin lama. */
export const MAIL_JOB_ATTEMPTS = 4;
export const MAIL_JOB_BACKOFF_MS = 2_000;
