'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuthFlow, useInitialFlow } from '@/lib/auth-flow';
import { CodeScreen } from './code-screen';

/** Kode reset: kirim ulang memanggil /auth/forgot-password lagi (docs/auth.md). */
export function ResetCodeScreen() {
  const t = useTranslations();
  const router = useRouter();
  const { setFlow } = useAuthFlow();
  const { email } = useInitialFlow();

  useEffect(() => {
    if (!email) router.replace('/forgot-password');
  }, [email, router]);
  if (!email) return null;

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
