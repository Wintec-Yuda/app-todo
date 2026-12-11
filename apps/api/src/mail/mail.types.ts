import type { Lang } from '../common/language.js';

export const MAIL_QUEUE = 'mail';

/** Pekerjaan di antrean email. Sesi 3 menambah jenis untuk kode reset password. */
export interface VerifyEmailJob {
  type: 'verify-email';
  to: string;
  code: string;
  lang: Lang;
}

export type MailJob = VerifyEmailJob;

/** Dicoba 1 kali + 3 kali ulang (docs/auth.md), dengan jeda yang makin lama. */
export const MAIL_JOB_ATTEMPTS = 4;
export const MAIL_JOB_BACKOFF_MS = 2_000;
