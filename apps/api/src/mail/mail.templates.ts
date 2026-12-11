import type { Lang } from '../common/language.js';
import { CODE_TTL_SECONDS } from '../auth/verification-code.service.js';
import type { MailJob } from './mail.types.js';

export interface MailContent {
  subject: string;
  text: string;
  html: string;
}

const minutes = CODE_TTL_SECONDS / 60;

interface CodeMailText {
  subject: string;
  intro: string;
  validity: string;
  ignore: string;
}

const texts: Record<MailJob['type'], Record<Lang, CodeMailText>> = {
  'verify-email': {
    id: {
      subject: 'Kode verifikasi App Todo',
      intro: 'Kode verifikasi kamu:',
      validity: `Kode ini berlaku ${minutes} menit.`,
      ignore: 'Kalau kamu tidak mendaftar di App Todo, abaikan email ini.',
    },
    en: {
      subject: 'Your App Todo verification code',
      intro: 'Your verification code:',
      validity: `This code is valid for ${minutes} minutes.`,
      ignore: 'If you did not sign up for App Todo, you can ignore this email.',
    },
  },
  'reset-password': {
    id: {
      subject: 'Kode reset password App Todo',
      intro: 'Kode untuk membuat password baru:',
      validity: `Kode ini berlaku ${minutes} menit.`,
      ignore:
        'Kalau kamu tidak meminta reset password, abaikan email ini. Password kamu tidak berubah.',
    },
    en: {
      subject: 'Your App Todo password reset code',
      intro: 'Your code to set a new password:',
      validity: `This code is valid for ${minutes} minutes.`,
      ignore:
        'If you did not ask to reset your password, you can ignore this email. Your password has not changed.',
    },
  },
};

/** Isi email. Kode hanya berisi angka, jadi aman ditaruh di HTML. */
export function renderMail(job: MailJob): MailContent {
  const t = texts[job.type][job.lang];
  return {
    subject: t.subject,
    text: `${t.intro} ${job.code}\n\n${t.validity}\n${t.ignore}\n`,
    html: [
      `<p>${t.intro}</p>`,
      `<p style="font-size:28px;font-weight:bold;letter-spacing:6px">${job.code}</p>`,
      `<p>${t.validity}<br>${t.ignore}</p>`,
    ].join('\n'),
  };
}
