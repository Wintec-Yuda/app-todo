import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTasks } from '@/lib/tasks-store';
import { palette, radius, space } from '@/theme';
import { Button } from './button';
import { CheckIcon } from './icons';

/** Checkbox tugas: kotak 24 px, area ketuk 44 px (docs/ui-ux.md). Label = judul tugas. */
export function TaskCheckbox({
  label,
  checked,
  disabled,
  onPress,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.checkboxHit}
    >
      <View style={[styles.checkbox, checked && styles.checkboxOn]}>
        {checked && <CheckIcon color={palette.onPrimary} size={18} />}
      </View>
    </Pressable>
  );
}

/** Status tugas di Detail. */
export function StatusBadge({ done }: { done: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{done ? t('tasks.statusDone') : t('tasks.statusTodo')}</Text>
    </View>
  );
}

/** Koneksi realtime putus (docs/ui-ux.md): tulisan kecil; setelah tersambung, data dimuat ulang. */
export function ReconnectingNotice() {
  const { t } = useTranslation();
  return (
    <View style={styles.badge} accessibilityLiveRegion="polite">
      <Text accessibilityRole="text" style={styles.badgeText}>
        {t('tasks.reconnecting')}
      </Text>
    </View>
  );
}

/** Konfirmasi hapus dari bawah layar (mockup mobile-tugas). Ketuk di luar atau tombol Kembali = Batal. */
export function ConfirmDeleteSheet({
  visible,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} accessibilityLabel={t('tasks.cancel')} onPress={onCancel}>
        <SafeAreaView edges={['bottom']}>
          {/* Ketukan di dalam kartu tidak menutup konfirmasi. */}
          <Pressable style={styles.sheet} accessibilityRole="alert" onPress={() => undefined}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>
              {t('tasks.deleteConfirmTitle')}
            </Text>
            <Text style={styles.sheetBody}>{t('tasks.deleteConfirmBody')}</Text>
            <View style={styles.sheetActions}>
              <Button variant="danger" onPress={onConfirm}>
                {t('tasks.delete')}
              </Button>
              <Button variant="plain" onPress={onCancel}>
                {t('tasks.cancel')}
              </Button>
            </View>
          </Pressable>
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}

/** Pesan singkat di bawah layar untuk aksi yang gagal (docs/ui-ux.md, Kondisi). */
export function Toast({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <SafeAreaView edges={['bottom']} style={styles.toastWrap} pointerEvents="none">
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.toast}>
        {message}
      </Text>
    </SafeAreaView>
  );
}

/** Pesan dari TasksProvider; dipasang di layout tugas supaya tetap terlihat walau layar berpindah. */
export function TasksToast() {
  const { toast } = useTasks();
  return <Toast message={toast} />;
}

const styles = StyleSheet.create({
  checkboxHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: palette.inputBorder,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: palette.primary, borderColor: palette.primary },
  badge: {
    alignSelf: 'flex-start',
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: space.md - 4,
    borderRadius: 999,
    backgroundColor: palette.disabled,
  },
  badgeText: { fontSize: 14, color: palette.muted },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 22, 27, 0.2)' },
  sheet: {
    margin: space.md,
    padding: space.lg,
    gap: space.sm,
    backgroundColor: palette.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: palette.border,
  },
  sheetTitle: { fontSize: 18, fontWeight: '600', color: palette.foreground },
  sheetBody: { fontSize: 15, lineHeight: 22, color: palette.muted },
  sheetActions: { marginTop: space.sm, gap: space.sm },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', padding: space.md },
  toast: {
    maxWidth: 480,
    overflow: 'hidden',
    borderRadius: radius.control,
    backgroundColor: palette.foreground,
    color: palette.surface,
    paddingHorizontal: space.md,
    paddingVertical: space.md - 4,
    fontSize: 14,
    marginBottom: 72,
  },
});
