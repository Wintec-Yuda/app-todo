import { type TaskFormInput, type TaskFormValues, taskFormSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { type ReactNode, useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { TextField } from '@/components/fields';
import { type SaveResult, useTask, useTasks } from '@/lib/tasks-store';
import { useGoneRedirect } from '@/lib/use-gone-redirect';
import { palette, space } from '@/theme';

/** Layar Tambah tugas (docs/ui-ux.md: di mobile, Tambah dan Ubah berupa layar sendiri). */
export function NewTaskScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { create } = useTasks();
  const open = useOpenRef();
  return (
    <TaskFormLayout title={t('tasks.addTask')}>
      <TitleForm
        initial=""
        onSave={async (title) => {
          if ((await create(title)) && open.current) router.back();
        }}
      />
    </TaskFormLayout>
  );
}

/**
 * Layar Ubah tugas. Isi form diambil sekali saat dibuka, jadi perubahan dari perangkat lain
 * tidak menimpa ketikan user; simpanan terakhir yang dipakai (docs/realtime.md). Kalau tugas
 * dihapus di perangkat lain: "Tugas sudah dihapus", lalu kembali ke daftar.
 */
export function EditTaskScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const store = useTasks();
  const { task, gone } = useTask(id);
  const open = useOpenRef();
  useGoneRedirect(gone);

  let content;
  if (gone) {
    content = (
      <Text accessibilityRole="alert" style={styles.gone}>
        {t('tasks.deleted')}
      </Text>
    );
  } else if (!task) {
    content = <ActivityIndicator color={palette.primary} accessibilityLabel={t('common.loading')} />;
  } else {
    content = (
      <TitleForm
        initial={task.title}
        onSave={async (title) => {
          const result: SaveResult = await store.rename(id, title);
          if (result === 'ok' && open.current) router.back();
        }}
      />
    );
  }

  return <TaskFormLayout title={t('tasks.editTitle')}>{content}</TaskFormLayout>;
}

/**
 * Layar masih terbuka. Kalau user menekan Batal saat Simpan masih berjalan, layar sudah ditutup;
 * jawaban API yang datang kemudian tidak boleh menutup layar lagi (daftar ikut tertutup).
 */
function useOpenRef() {
  const open = useRef(true);
  useEffect(
    () => () => {
      open.current = false;
    },
    [],
  );
  return open;
}

function TaskFormLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8} style={styles.cancel}>
            <Text style={styles.cancelText}>{t('tasks.cancel')}</Text>
          </Pressable>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <View style={styles.flex}>{children}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Input judul dan Simpan. Error setelah input ditinggalkan; Simpan nonaktif selama salah atau mengirim. */
function TitleForm({ initial, onSave }: { initial: string; onSave: (title: string) => Promise<void> }) {
  const { t } = useTranslation();
  const form = useForm<TaskFormInput, unknown, TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    mode: 'onTouched',
    defaultValues: { title: initial },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  // Judul lama sudah valid, jadi Simpan langsung aktif di layar Ubah.
  useEffect(() => {
    if (initial) void form.trigger();
  }, [form, initial]);

  const onSubmit = form.handleSubmit(({ title }) => onSave(title));

  return (
    <View style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Controller
          control={form.control}
          name="title"
          render={({ field }) => (
            <TextField
              label={t('tasks.titleLabel')}
              hint={t('tasks.titleHint')}
              error={errors.title?.message}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => void onSubmit()}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              editable={!isSubmitting}
            />
          )}
        />
      </ScrollView>
      <View style={styles.footer}>
        <Button onPress={() => void onSubmit()} disabled={!isValid} loading={isSubmitting}>
          {t('tasks.save')}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  flex: { flex: 1 },
  top: { paddingHorizontal: space.lg, paddingTop: space.md, alignItems: 'flex-start' },
  cancel: { minHeight: 44, justifyContent: 'center' },
  cancelText: { fontSize: 16, color: palette.muted },
  title: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    fontSize: 30,
    fontWeight: '700',
    color: palette.foreground,
    letterSpacing: -0.5,
  },
  form: { paddingHorizontal: space.lg, paddingTop: space.lg },
  footer: { paddingHorizontal: space.lg, paddingVertical: space.md },
  gone: { paddingHorizontal: space.lg, paddingTop: space.xl, fontSize: 16, color: palette.muted, textAlign: 'center' },
});
