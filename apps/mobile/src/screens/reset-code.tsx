import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CodeScreen } from '@/components/code-screen';
import { api } from '@/lib/api';
import { useAuthFlow, useInitialFlow } from '@/lib/auth-flow';

/** Kode reset: kirim ulang memanggil /auth/forgot-password lagi (docs/auth.md). */
export function ResetCodeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { setFlow } = useAuthFlow();
  const { email } = useInitialFlow();

  if (!email) return <Redirect href="/forgot-password" />;

  return (
    <CodeScreen
      title={t('resetCode.title')}
      description={t('resetCode.description')}
      submitLabel={t('resetCode.submit')}
      onVerify={async (code) => {
        const { resetToken } = await api.verifyResetCode(email, code);
        setFlow({ resetToken });
        router.push('/new-password');
      }}
      onResend={() => api.forgotPassword(email)}
    />
  );
}
