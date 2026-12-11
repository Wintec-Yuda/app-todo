import { type ForgotPasswordInput, type ForgotPasswordValues, forgotPasswordSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AuthScreen } from '@/components/auth-screen';
import { Button, TextLink } from '@/components/button';
import { FormError, TextField } from '@/components/fields';
import { api, errorKey } from '@/lib/api';
import { useAuthFlow } from '@/lib/auth-flow';
import { space } from '@/theme';

export function ForgotPasswordScreen() {
  const { t } = useTranslation();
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
      <FormError message={serverError} />
      <Button onPress={onSubmit} disabled={!isValid} loading={isSubmitting}>
        {t('forgotPassword.submit')}
      </Button>
      <View style={styles.back}>
        <TextLink onPress={() => router.dismissTo('/login')}>{t('forgotPassword.backToLogin')}</TextLink>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  back: { alignItems: 'center', marginTop: space.sm },
});
