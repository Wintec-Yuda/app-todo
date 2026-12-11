import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palette, radius, space } from '@/theme';
import { CheckIcon } from './icons';

/** Kerangka layar akun: satu kolom dengan judul besar, sama dengan form web (docs/ui-ux.md, mockup mobile-akun). */
export function AuthScreen({
  title,
  description,
  logo = false,
  children,
}: {
  title: string;
  description?: string;
  logo?: boolean;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {logo && (
            <View style={styles.logo}>
              <CheckIcon color={palette.onPrimary} size={24} />
            </View>
          )}
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
          <View style={styles.body}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space.lg, paddingTop: 56, paddingBottom: space.xl },
  logo: {
    width: 48,
    height: 48,
    borderRadius: radius.control,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  title: { fontSize: 30, fontWeight: '700', color: palette.foreground, letterSpacing: -0.5 },
  description: { marginTop: space.md, fontSize: 16, lineHeight: 24, color: palette.muted },
  body: { marginTop: space.xl, gap: space.md },
});
