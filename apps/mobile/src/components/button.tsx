import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { CONTROL_HEIGHT, palette, radius, space } from '@/theme';

/**
 * - `primary`: latar biru (aksi utama).
 * - `secondary`: garis, teks biru (misalnya Coba lagi).
 * - `plain`: garis, teks biasa (Batal di konfirmasi hapus).
 * - `danger`: latar merah (Hapus di konfirmasi).
 * - `danger-outline`: garis, teks merah (Hapus di Detail).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'plain' | 'danger' | 'danger-outline';

const FILLED: Record<ButtonVariant, boolean> = {
  primary: true,
  danger: true,
  secondary: false,
  plain: false,
  'danger-outline': false,
};

const TEXT: Record<ButtonVariant, string> = {
  primary: palette.onPrimary,
  danger: palette.onPrimary,
  secondary: palette.primary,
  plain: palette.foreground,
  'danger-outline': palette.danger,
};

/**
 * Tombol. Nonaktif saat form belum benar, dan menampilkan indikator berputar saat mengirim
 * (docs/ui-ux.md, Kondisi). `icon` tampil di kiri teks, misalnya + pada Tambah tugas.
 */
export function Button({
  children,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  icon,
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: ButtonVariant;
  icon?: (color: string) => ReactNode;
}) {
  const inactive = disabled || loading;
  const filled = FILLED[variant];
  const textColor = inactive && filled ? palette.muted : TEXT[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        filled ? { backgroundColor: variant === 'danger' ? palette.danger : palette.primary } : styles.outline,
        inactive && filled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? <ActivityIndicator color={textColor} testID="button-spinner" /> : icon?.(textColor)}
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
  outline: { borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface },
  disabled: { backgroundColor: palette.disabled },
  pressed: { opacity: 0.8 },
  label: { fontSize: 16, fontWeight: '600' },
  link: { fontSize: 15, fontWeight: '600', color: palette.primary },
});
