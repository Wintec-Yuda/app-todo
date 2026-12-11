'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { TextLink } from '@/components/auth-screen';
import { api } from '@/lib/api';
import { useAuthFlow, useInitialFlow } from '@/lib/auth-flow';
import { CodeScreen } from './code-screen';

/** Verifikasi kode sesudah Register, atau sesudah Login dengan akun yang belum diverifikasi. */
export function VerifyScreen() {
  const t = useTranslations();
  const router = useRouter();
  const { setFlow } = useAuthFlow();
  const { email, password } = useInitialFlow();

  // Password hanya ada di memori; kalau halaman dimuat ulang, user mulai lagi dari Register.
  useEffect(() => {
    if (!email || !password) router.replace('/register');
  }, [email, password, router]);
  if (!email || !password) return null;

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
      footer={<TextLink href="/register">{t('verify.changeEmail')}</TextLink>}
    />
  );
}
