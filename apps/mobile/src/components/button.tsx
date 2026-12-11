import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { CONTROL_HEIGHT, palette, radius, space } from '@/theme';

/**
 * Tombol utama (latar biru) atau sekunder (garis). Nonaktif saat form belum benar,
 * dan menampilkan indikator berputar saat mengirim (docs/ui-ux.md, Kondisi).
 */
export function Button({
  children,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  const inactive = disabled || loading;
  const primary = variant === 'primary';
  const textColor = inactive && primary ? palette.muted : primary ? palette.onPrimary : palette.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        inactive && primary && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading && <ActivityIndicator color={textColor} testID="button-spinner" />}
      <Text style={[styles.label, { color: textColor }]}>{children}</Text>
    </Pressable>
  );
}

/** Teks yang bisa diketuk, misalnya "Lupa password?" atau "Daftar". */
export function TextLink({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={12}>
      {({ pressed }) => <Text style={[styles.link, pressed && styles.pressed]}>{children}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: CONTROL_HEIGHT,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primary: { backgroundColor: palette.primary },
  secondary: { borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface },
  disabled: { backgroundColor: palette.disabled },
  pressed: { opacity: 0.8 },
  label: { fontSize: 16, fontWeight: '600' },
  link: { fontSize: 15, fontWeight: '600', color: palette.primary },
});
