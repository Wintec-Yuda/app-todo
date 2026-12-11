import { type CodeFormValues, codeFormSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { errorKey } from '@/lib/api';
import { formatSeconds, useCountdown } from '@/lib/use-countdown';
import { palette, space } from '@/theme';
import { AuthScreen } from './auth-screen';
import { Button } from './button';
import { CodeField, FormError, FormNotice } from './fields';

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
  description: string;
  submitLabel: string;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
  errorOverrides?: Partial<Record<string, string>>;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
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

  return (
    <AuthScreen title={title} description={description}>
      <Controller
        control={form.control}
        name="code"
        render={({ field }) => (
          <CodeField
            label={t('common.code')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.code?.message}
          />
        )}
      />
      <FormError message={serverError} />
      <Button onPress={onSubmit} disabled={!isValid} loading={isSubmitting}>
        {submitLabel}
      </Button>
      <View style={styles.footer}>
        <FormNotice message={notice} />
        {left > 0 ? (
          <Text style={styles.muted} accessibilityLiveRegion="polite">
            {t('common.resendIn', { time: formatSeconds(left) })}
          </Text>
        ) : (
          <View style={styles.full}>
            <Button variant="secondary" onPress={resend} loading={resending}>
              {t('common.resendCode')}
            </Button>
          </View>
        )}
        {footer}
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center', gap: space.md, marginTop: space.sm },
  muted: { fontSize: 15, color: palette.muted },
  full: { alignSelf: 'stretch' },
});
