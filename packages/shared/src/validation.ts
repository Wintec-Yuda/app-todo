import { z } from 'zod';

/**
 * Skema form yang dipakai web dan mobile. Aturannya sama dengan BE (docs/api.md, docs/auth.md),
 * tetapi hanya untuk kenyamanan: BE tetap memeriksa semuanya.
 *
 * Pesan error berupa kunci terjemahan (lihat i18n/id.json), bukan teks, supaya client
 * menerjemahkannya sesuai bahasa.
 */

export const PASSWORD_MIN = 8;
/** bcrypt hanya membaca 72 byte pertama; karena hanya ASCII, 72 karakter = 72 byte. */
export const PASSWORD_MAX = 72;
/** Huruf latin, angka, spasi, dan simbol keyboard biasa (ASCII 0x20-0x7E). */
export const PASSWORD_PATTERN = /^[\x20-\x7E]+$/;
export const EMAIL_MAX = 254;
export const CODE_LENGTH = 6;

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'validation.emailRequired')
  .max(EMAIL_MAX, 'validation.emailInvalid')
  .toLowerCase()
  .pipe(z.email('validation.emailInvalid'));

/** Password baru: register dan reset password. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN, 'validation.passwordMin')
  .max(PASSWORD_MAX, 'validation.passwordMax')
  .regex(PASSWORD_PATTERN, 'validation.passwordChars');

/** Password saat login hanya dibandingkan dengan hash di BE, jadi cukup tidak kosong. */
export const loginPasswordSchema = z
  .string()
  .min(1, 'validation.passwordRequired')
  .max(PASSWORD_MAX, 'validation.passwordMax');

export const codeSchema = z.string().regex(/^\d{6}$/, 'validation.codeFormat');

export const loginSchema = z.object({ email: emailSchema, password: loginPasswordSchema });
export const registerSchema = z.object({ email: emailSchema, password: newPasswordSchema });
export const codeFormSchema = z.object({ code: codeSchema });
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const newPasswordFormSchema = z.object({ newPassword: newPasswordSchema });

export type LoginInput = z.input<typeof loginSchema>;
export type LoginValues = z.output<typeof loginSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterValues = z.output<typeof registerSchema>;
export type CodeFormValues = z.output<typeof codeFormSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type ForgotPasswordValues = z.output<typeof forgotPasswordSchema>;
export type NewPasswordFormValues = z.output<typeof newPasswordFormSchema>;

/** Judul tugas: spasi di ujung dibuang, lalu 1 sampai 100 karakter (docs/api.md). */
export const TITLE_MAX = 100;

export const taskTitleSchema = z
  .string()
  .trim()
  .min(1, 'validation.titleRequired')
  .max(TITLE_MAX, 'validation.titleMax');

export const taskFormSchema = z.object({ title: taskTitleSchema });

export type TaskFormInput = z.input<typeof taskFormSchema>;
export type TaskFormValues = z.output<typeof taskFormSchema>;
