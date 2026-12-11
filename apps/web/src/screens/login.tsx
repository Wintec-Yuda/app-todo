'use client';

import { type LoginInput, type LoginValues, loginSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthScreen, TextLink } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormError, FormNotice, PasswordField, TextField } from '@/components/fields';
import { CheckIcon } from '@/components/icons';
import { ApiError, api, errorKey } from '@/lib/api';
import { useAuthFlow, useInitialFlow } from '@/lib/auth-flow';

export function LoginScreen() {
  const t = useTranslations();
  const router = useRouter();
  const { setFlow } = useAuthFlow();
  const { passwordChanged } = useInitialFlow();
  const [serverError, setServerError] = useState<string>();
  const form = useForm<LoginInput, unknown, LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  // Pesan "password sudah diganti" cukup tampil sekali.
  useEffect(() => {
    if (passwordChanged) setFlow({});
  }, [passwordChanged, setFlow]);

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    setServerError(undefined);
    try {
      await api.login(email, password);
      router.replace('/tasks');
    } catch (error) {
      // Akun belum diverifikasi: API sudah mengirim kode baru, jadi lanjut ke Verifikasi kode.
      if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
        setFlow({ email, password });
        router.push('/verify');
        return;
      }
      setServerError(t(`errors.${errorKey(error)}`));
    }
  });

  return (
    <AuthScreen
      title={t('login.title')}
      logo={
        <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-primary text-on-primary">
          <CheckIcon className="size-6" />
        </div>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormNotice message={passwordChanged ? t('login.passwordChanged') : undefined} />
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
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <div className="flex justify-end">
          <TextLink href="/forgot-password">{t('login.forgotPassword')}</TextLink>
        </div>
        <FormError message={serverError} />
        <Button type="submit" disabled={!isValid} loading={isSubmitting}>
          {t('login.submit')}
        </Button>
      </form>
      <p className="text-center text-muted">
        {t('login.noAccount')} <TextLink href="/register">{t('login.toRegister')}</TextLink>
      </p>
    </AuthScreen>
  );
}
