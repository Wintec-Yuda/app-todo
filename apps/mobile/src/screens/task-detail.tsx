import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { ChevronLeftIcon } from '@/components/icons';
import { ConfirmDeleteSheet, ReconnectingNotice, StatusBadge } from '@/components/task-parts';
import { useTask, useTasks } from '@/lib/tasks-store';
import { useGoneRedirect } from '@/lib/use-gone-redirect';
import { palette, radius, space } from '@/theme';

/**
 * Detail tugas: judul, status, Ubah, dan Hapus (docs/ui-ux.md, mockup mobile-tugas). Data dari
 * daftar di TasksProvider, jadi perubahan dari perangkat lain langsung terlihat. Dihapus di
 * perangkat lain: "Tugas sudah dihapus", lalu kembali ke daftar.
 */
export function TaskDetailScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const store = useTasks();
  const { task, gone } = useTask(id);
  const [confirming, setConfirming] = useState(false);
  useGoneRedirect(gone);

  function confirmDelete() {
    setConfirming(false);
    if (!task) return;
    // Sama dengan hapus di daftar: langsung kembali; kalau API gagal, tugas muncul lagi dengan pesan.
    router.back();
    void store.remove(task);
  }

  let content;
  if (gone) {
    content = (
      <Text accessibilityRole="alert" style={styles.message}>
        {t('tasks.deleted')}
      </Text>
    );
  } else if (store.status === 'error') {
    content = (
      <View style={styles.center}>
        <Text accessibilityRole="alert" style={styles.error}>
          {t(store.error ?? 'errors.GENERIC')}
        </Text>
        <Button variant="secondary" onPress={() => void store.load()}>
          {t('common.retry')}
        </Button>
      </View>
    );
  } else if (!task) {
    content = (
      <View style={styles.center}>
        <ActivityIndicator color={palette.primary} accessibilityLabel={t('common.loading')} />
      </View>
    );
  } else {
    content = (
      <>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.card}>
            <Text accessibilityRole="header" style={[styles.title, task.done && styles.titleDone]}>
              {task.title}
            </Text>
            <StatusBadge done={task.done} />
          </View>
        </ScrollView>
        <View style={styles.actions}>
          <Button onPress={() => router.push(`/tasks/${id}/edit`)}>{t('tasks.edit')}</Button>
          <Button variant="danger-outline" onPress={() => setConfirming(true)}>
            {t('tasks.delete')}
          </Button>
        </View>
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <ChevronLeftIcon color={palette.muted} size={20} />
          <Text style={styles.backText}>{t('tasks.back')}</Text>
        </Pressable>
        {store.realtime === 'reconnecting' && <ReconnectingNotice />}
      </View>
      {content}
      <ConfirmDeleteSheet visible={confirming} onConfirm={confirmDelete} onCancel={() => setConfirming(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  top: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm, alignItems: 'flex-start' },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.xs, marginLeft: -4 },
  backText: { fontSize: 16, color: palette.muted },
  pressed: { opacity: 0.6 },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.md },
  card: {
    gap: space.md,
    padding: space.lg,
    backgroundColor: palette.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: palette.border,
  },
  title: { fontSize: 28, fontWeight: '700', color: palette.foreground, letterSpacing: -0.5 },
  titleDone: { color: palette.muted, textDecorationLine: 'line-through' },
  actions: { marginTop: 'auto', paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.lg },
  error: { fontSize: 15, color: palette.danger, textAlign: 'center' },
  message: { paddingHorizontal: space.lg, paddingTop: space.xl, fontSize: 16, color: palette.muted, textAlign: 'center' },
});
