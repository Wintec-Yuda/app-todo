import { type RegisterInput, type RegisterValues, registerSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { AuthScreen } from '@/components/auth-screen';
import { Button, TextLink } from '@/components/button';
import { FormError, PasswordField, TextField } from '@/components/fields';
import { api, errorKey } from '@/lib/api';
import { useAuthFlow } from '@/lib/auth-flow';
import { palette, space } from '@/theme';

export function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { flow, setFlow } = useAuthFlow();
  const [serverError, setServerError] = useState<string>();
  const form = useForm<RegisterInput, unknown, RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    // "Ganti email" dari Verifikasi kode (sesudah Login) membuka layar ini dengan email terakhir.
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
            hint={t('common.passwordHint')}
            autoComplete="new-password"
            textContentType="newPassword"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
          />
        )}
      />
      <FormError message={serverError} />
      <Button onPress={onSubmit} disabled={!isValid} loading={isSubmitting}>
        {t('register.submit')}
      </Button>
      <View style={styles.switch}>
        <Text style={styles.muted}>{t('register.haveAccount')}</Text>
        <TextLink onPress={() => router.dismissTo('/login')}>{t('register.toLogin')}</TextLink>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.xs, marginTop: space.sm },
  muted: { fontSize: 15, color: palette.muted },
});
