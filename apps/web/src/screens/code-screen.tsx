'use client';

import { type CodeFormValues, codeFormSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { CodeField, FormError, FormNotice } from '@/components/fields';
import { errorKey } from '@/lib/api';
import { formatSeconds, useCountdown } from '@/lib/use-countdown';

/** Jeda kirim ulang kode (docs/auth.md). */
export const RESEND_SECONDS = 60;

/**
 * Layar isi kode 6 angka, dipakai Verifikasi kode dan Kode reset.
 * Hitung mundur dimulai saat layar dibuka, karena kode baru saja dikirim.
 */
export function CodeScreen({
  title,
  description,
  submitLabel,
  onVerify,
  onResend,
  errorOverrides,
  footer,
}: {
  title: string;
  description: ReactNode;
  submitLabel: string;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
  errorOverrides?: Partial<Record<string, string>>;
  footer?: ReactNode;
}) {
  const t = useTranslations();
  const { left, restart } = useCountdown(RESEND_SECONDS);
  const [serverError, setServerError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [resending, setResending] = useState(false);
  const form = useForm<CodeFormValues>({
    resolver: zodResolver(codeFormSchema),
    mode: 'onTouched',
    defaultValues: { code: '' },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ code }) => {
    setServerError(undefined);
    setNotice(undefined);
    try {
      await onVerify(code);
    } catch (error) {
      setServerError(t(`errors.${errorKey(error, errorOverrides)}`));
    }
  });

  async function resend() {
    setServerError(undefined);
    setNotice(undefined);
    setResending(true);
    try {
      await onResend();
      form.reset({ code: '' });
      setNotice(t('common.codeResent'));
      restart();
    } catch (error) {
      setServerError(t(`errors.${errorKey(error)}`));
    } finally {
      setResending(false);
    }
  }

  // Hanya angka yang masuk ke input.
  const codeField = form.register('code', {
    onChange: (event: { target: HTMLInputElement }) => {
      event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6);
    },
  });

  return (
    <AuthScreen title={title} description={description}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <CodeField label={t('common.code')} error={errors.code?.message} {...codeField} />
        <FormError message={serverError} />
        <Button type="submit" disabled={!isValid} loading={isSubmitting}>
          {submitLabel}
        </Button>
      </form>
      <div className="flex flex-col items-center gap-4 text-center">
        <FormNotice message={notice} />
        {left > 0 ? (
          <p className="text-muted" aria-live="polite">
            {t('common.resendIn', { time: formatSeconds(left) })}
          </p>
        ) : (
          <Button variant="secondary" onClick={resend} loading={resending} className="w-full">
            {t('common.resendCode')}
          </Button>
        )}
        {footer}
      </div>
    </AuthScreen>
  );
}
