import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { CONTROL_HEIGHT, palette, radius, space } from '@/theme';
import { EyeIcon, EyeOffIcon } from './icons';

type FieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  /** Syarat yang tampil di bawah input sejak awal, misalnya "Minimal 8 karakter". */
  hint?: string;
  /** Kunci terjemahan pesan error (dari skema Zod). */
  error?: string;
  /** Isi tambahan di kanan kotak input, misalnya tombol tampilkan password. */
  trailing?: ReactNode;
  inputStyle?: TextInputProps['style'];
};

/**
 * Input dengan label, syarat, dan pesan error merah di bawahnya (docs/ui-ux.md, Validasi form).
 * Kalau ada error, pesan error menggantikan syarat.
 */
export function TextField({ label, hint, error, trailing, inputStyle, ...props }: FieldProps) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const note = error ? t(error) : hint;
  const borderColor = error ? palette.danger : focused ? palette.primary : palette.inputBorder;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, { borderColor }]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={note}
          aria-invalid={error ? true : undefined}
          placeholderTextColor={palette.muted}
          style={[styles.input, inputStyle]}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
        />
        {trailing}
      </View>
      {note ? (
        <Text style={[styles.note, error ? styles.error : null]} accessibilityLiveRegion={error ? 'polite' : 'none'}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

/** Input password yang bisa ditampilkan. */
export function PasswordField(props: Omit<FieldProps, 'secureTextEntry' | 'trailing'>) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      trailing={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? t('common.hidePassword') : t('common.showPassword')}
          onPress={() => setVisible((v) => !v)}
          hitSlop={8}
          style={styles.eye}
        >
          {visible ? <EyeOffIcon color={palette.muted} size={20} /> : <EyeIcon color={palette.muted} size={20} />}
        </Pressable>
      }
    />
  );
}

/** Input kode 6 angka; hanya angka yang masuk. */
export function CodeField({ onChangeText, ...props }: Omit<FieldProps, 'keyboardType' | 'maxLength'>) {
  return (
    <TextField
      {...props}
      keyboardType="number-pad"
      maxLength={6}
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      onChangeText={(text) => onChangeText?.(text.replace(/\D/g, '').slice(0, 6))}
      inputStyle={styles.code}
    />
  );
}

/** Pesan error dari server, di atas tombol. */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.formError}>
      {message}
    </Text>
  );
}

/** Pesan berhasil, misalnya "Kode baru sudah dikirim." */
export function FormNotice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Text accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.notice} testID="form-notice">
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.sm },
  label: { fontSize: 14, fontWeight: '500', color: palette.foreground },
  box: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.control,
    backgroundColor: palette.surface,
  },
  input: {
    flex: 1,
    minHeight: CONTROL_HEIGHT - 2,
    paddingHorizontal: space.md,
    fontSize: 16,
    color: palette.foreground,
  },
  code: { fontSize: 24, letterSpacing: 12, textAlign: 'center', fontVariant: ['tabular-nums'] },
  eye: { width: CONTROL_HEIGHT, height: CONTROL_HEIGHT - 2, alignItems: 'center', justifyContent: 'center' },
  note: { fontSize: 13, color: palette.muted },
  error: { color: palette.danger },
  formError: { fontSize: 14, color: palette.danger },
  notice: {
    fontSize: 14,
    color: palette.foreground,
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: radius.control,
    padding: space.md,
    overflow: 'hidden',
  },
});
