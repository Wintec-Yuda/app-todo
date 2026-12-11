import { Stack } from 'expo-router';
import { AuthFlowProvider } from '@/lib/auth-flow';
import { palette } from '@/theme';

/** Layar akun berbagi data alur (email, password, resetToken) di memori; lihat lib/auth-flow.tsx. */
export default function AuthLayout() {
  return (
    <AuthFlowProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }} />
    </AuthFlowProvider>
  );
}
