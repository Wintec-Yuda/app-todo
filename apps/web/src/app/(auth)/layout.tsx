import type { ReactNode } from 'react';
import { AuthFlowProvider } from '@/lib/auth-flow';

// Semua layar akun berbagi satu AuthFlowProvider, supaya email dan password terbawa antarlayar.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthFlowProvider>{children}</AuthFlowProvider>;
}
