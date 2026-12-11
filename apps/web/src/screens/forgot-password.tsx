'use client';

import { type ForgotPasswordInput, type ForgotPasswordValues, forgotPasswordSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthScreen, TextLink } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormError, TextField } from '@/components/fields';
import { api, errorKey } from '@/lib/api';
import { useAuthFlow } from '@/lib/auth-flow';

export function ForgotPasswordScreen() {
  const t = useTranslations();
  const router = useRouter();
  const { setFlow } = useAuthFlow();
  const [serverError, setServerError] = useState<string>();
  const form = useForm<ForgotPasswordInput, unknown, ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email }) => {
    setServerError(undefined);
    try {
      // API selalu menjawab sama, terdaftar atau tidak.
      await api.forgotPassword(email);
      setFlow({ email });
      router.push('/reset-code');
    } catch (error) {
      setServerError(t(`errors.${errorKey(error)}`));
    }
  });

  return (
    <AuthScreen title={t('forgotPassword.title')} description={t('forgotPassword.description')}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextField
          label={t('common.email')}
          type="email"
          autoComplete="email"
          placeholder={t('common.emailPlaceholder')}
          error={errors.email?.message}
          {...form.register('email')}
        />
        <FormError message={serverError} />
        <Button type="submit" disabled={!isValid} loading={isSubmitting}>
          {t('forgotPassword.submit')}
        </Button>
      </form>
      <p className="text-center">
        <TextLink href="/login">{t('forgotPassword.backToLogin')}</TextLink>
      </p>
    </AuthScreen>
  );
}
