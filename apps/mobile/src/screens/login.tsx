import { type LoginInput, type LoginValues, loginSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { AuthScreen } from '@/components/auth-screen';
import { Button, TextLink } from '@/components/button';
import { FormError, FormNotice, PasswordField, TextField } from '@/components/fields';
import { ApiError, api, errorKey } from '@/lib/api';
import { useAuthFlow } from '@/lib/auth-flow';
import { palette, space } from '@/theme';

export function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { flow, setFlow } = useAuthFlow();
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const form = useForm<LoginInput, unknown, LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  // Sesudah password diganti, Password baru kembali ke layar ini (yang masih terbuka di bawahnya).
  // Pesannya cukup tampil sekali.
  useEffect(() => {
    if (!flow.passwordChanged) return;
    setPasswordChanged(true);
    setFlow({});
  }, [flow.passwordChanged, setFlow]);

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    setServerError(undefined);
    setPasswordChanged(false);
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
    <AuthScreen title={t('login.title')} logo>
      <FormNotice message={passwordChanged ? t('login.passwordChanged') : undefined} />
      <Controller
        control={form.control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t('common.email')}
            placeholder={t('common.emailPlaceholder')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="password"
        render={({ field }) => (
          <PasswordField
            label={t('common.password')}
            autoComplete="current-password"
            textContentType="password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
          />
        )}
      />
      <View style={styles.forgot}>
        <TextLink onPress={() => router.push('/forgot-password')}>{t('login.forgotPassword')}</TextLink>
      </View>
      <FormError message={serverError} />
      <Button onPress={onSubmit} disabled={!isValid} loading={isSubmitting}>
        {t('login.submit')}
      </Button>
      <View style={styles.switch}>
        <Text style={styles.muted}>{t('login.noAccount')}</Text>
        <TextLink onPress={() => router.push('/register')}>{t('login.toRegister')}</TextLink>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignItems: 'flex-end' },
  switch: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.xs, marginTop: space.sm },
  muted: { fontSize: 15, color: palette.muted },
});
