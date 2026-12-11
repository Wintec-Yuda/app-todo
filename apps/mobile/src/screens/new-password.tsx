import { type NewPasswordFormValues, newPasswordFormSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormError, PasswordField } from '@/components/fields';
import { api, errorKey } from '@/lib/api';
import { useAuthFlow, useInitialFlow } from '@/lib/auth-flow';

export function NewPasswordScreen() {
  const { t } = useTranslation();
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

  const onSubmit = form.handleSubmit(async ({ newPassword }) => {
    if (!resetToken) return;
    setServerError(undefined);
    try {
      await api.resetPassword(resetToken, newPassword);
      // Semua sesi sudah dicabut API; user login dengan password baru.
      setFlow({ passwordChanged: true });
      router.dismissTo('/login');
    } catch (error) {
      // INVALID_CODE di sini berarti resetToken habis atau sudah dipakai.
      setServerError(t(`errors.${errorKey(error, { INVALID_CODE: 'INVALID_RESET_TOKEN' })}`));
    }
  });

  if (!resetToken) return <Redirect href="/forgot-password" />;

  return (
    <AuthScreen title={t('newPassword.title')}>
      <Controller
        control={form.control}
        name="newPassword"
        render={({ field }) => (
          <PasswordField
            label={t('newPassword.label')}
            hint={t('common.passwordHint')}
            autoComplete="new-password"
            textContentType="newPassword"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.newPassword?.message}
          />
        )}
      />
      <FormError message={serverError} />
      <Button onPress={onSubmit} disabled={!isValid} loading={isSubmitting}>
        {t('newPassword.submit')}
      </Button>
    </AuthScreen>
  );
}
