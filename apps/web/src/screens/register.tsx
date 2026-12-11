'use client';

import { type RegisterInput, type RegisterValues, registerSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthScreen, TextLink } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormError, PasswordField, TextField } from '@/components/fields';
import { api, errorKey } from '@/lib/api';
import { useAuthFlow } from '@/lib/auth-flow';

export function RegisterScreen() {
  const t = useTranslations();
  const router = useRouter();
  const { flow, setFlow } = useAuthFlow();
  const [serverError, setServerError] = useState<string>();
  const form = useForm<RegisterInput, unknown, RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    // "Ganti email" dari Verifikasi kode kembali ke sini dengan email terakhir.
    defaultValues: { email: flow.email ?? '', password: '' },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    setServerError(undefined);
    try {
      await api.register(email, password);
      // Verifikasi kode butuh email dan password yang sama (docs/auth.md).
      setFlow({ email, password });
      router.push('/verify');
    } catch (error) {
      setServerError(t(`errors.${errorKey(error)}`));
    }
  });

  return (
    <AuthScreen title={t('register.title')}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextField
          label={t('common.email')}
          type="email"
          autoComplete="email"
          placeholder={t('common.emailPlaceholder')}
          error={errors.email?.message}
          {...form.register('email')}
        />
        <PasswordField
          label={t('common.password')}
          autoComplete="new-password"
          hint={t('common.passwordHint')}
          error={errors.password?.message}
          {...form.register('password')}
        />
        <FormError message={serverError} />
        <Button type="submit" disabled={!isValid} loading={isSubmitting}>
          {t('register.submit')}
        </Button>
      </form>
      <p className="text-center text-muted">
        {t('register.haveAccount')} <TextLink href="/login">{t('register.toLogin')}</TextLink>
      </p>
    </AuthScreen>
  );
}
