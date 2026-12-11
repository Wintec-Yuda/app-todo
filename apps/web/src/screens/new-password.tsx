'use client';

import { type NewPasswordFormValues, newPasswordFormSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormError, PasswordField } from '@/components/fields';
import { api, errorKey } from '@/lib/api';
import { useAuthFlow, useInitialFlow } from '@/lib/auth-flow';

export function NewPasswordScreen() {
  const t = useTranslations();
  const router = useRouter();
  const { setFlow } = useAuthFlow();
  const { resetToken } = useInitialFlow();
  const [serverError, setServerError] = useState<string>();
  const form = useForm<NewPasswordFormValues>({
    resolver: zodResolver(newPasswordFormSchema),
    mode: 'onTouched',
    defaultValues: { newPassword: '' },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  useEffect(() => {
    if (!resetToken) router.replace('/forgot-password');
  }, [resetToken, router]);

  const onSubmit = form.handleSubmit(async ({ newPassword }) => {
    if (!resetToken) return;
    setServerError(undefined);
    try {
      await api.resetPassword(resetToken, newPassword);
      // Semua sesi sudah dicabut API; user login dengan password baru.
      setFlow({ passwordChanged: true });
      router.replace('/login');
    } catch (error) {
      // INVALID_CODE di sini berarti resetToken habis atau sudah dipakai.
      setServerError(t(`errors.${errorKey(error, { INVALID_CODE: 'INVALID_RESET_TOKEN' })}`));
    }
  });

  if (!resetToken) return null;

  return (
    <AuthScreen title={t('newPassword.title')}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <PasswordField
          label={t('newPassword.label')}
          autoComplete="new-password"
          hint={t('common.passwordHint')}
          error={errors.newPassword?.message}
          {...form.register('newPassword')}
        />
        <FormError message={serverError} />
        <Button type="submit" disabled={!isValid} loading={isSubmitting}>
          {t('newPassword.submit')}
        </Button>
      </form>
    </AuthScreen>
  );
}
