import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TextLink } from '@/components/button';
import { CodeScreen } from '@/components/code-screen';
import { api } from '@/lib/api';
import { useAuthFlow, useInitialFlow } from '@/lib/auth-flow';

/** Verifikasi kode sesudah Register, atau sesudah Login dengan akun yang belum diverifikasi. */
export function VerifyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { setFlow } = useAuthFlow();
  const { email, password } = useInitialFlow();

  // Password hanya ada di memori; tanpa itu user mulai lagi dari Register.
  if (!email || !password) return <Redirect href="/register" />;

  return (
    <CodeScreen
      title={t('verify.title')}
      description={t('verify.description', { email })}
      submitLabel={t('verify.submit')}
      // Password berbeda dengan saat register terakhir: bukan kode yang salah.
      errorOverrides={{ INVALID_CREDENTIALS: 'VERIFY_INVALID_CREDENTIALS' }}
      onVerify={async (code) => {
        await api.verifyEmail(email, code, password);
        setFlow({});
        router.replace('/tasks');
      }}
      onResend={() => api.resendCode(email)}
      // Kembali ke Register (atau membukanya kalau datang dari Login), dengan email terakhir terisi.
      footer={<TextLink onPress={() => router.dismissTo('/register')}>{t('verify.changeEmail')}</TextLink>}
    />
  );
}
