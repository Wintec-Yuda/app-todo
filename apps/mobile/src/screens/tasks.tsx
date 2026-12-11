import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { MoreIcon, PencilIcon, PlusIcon, TrashIcon } from '@/components/icons';
import { ConfirmDeleteSheet, ReconnectingNotice, TaskCheckbox } from '@/components/task-parts';
import type { Task } from '@/lib/api';
import { useTasks } from '@/lib/tasks-store';
import { palette, radius, space } from '@/theme';

/**
 * Daftar tugas (docs/ui-ux.md, mockup mobile-daftar-tugas): yang belum selesai di atas, lalu
 * kelompok Selesai. Ketuk judul untuk Detail, pensil untuk Ubah, tempat sampah untuk hapus
 * (dengan konfirmasi). Tambah dan Ubah berupa layar sendiri. Data dari TasksProvider.
 */
export function TasksScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const store = useTasks();
  const [deleting, setDeleting] = useState<Task>();

  const todo = store.tasks.filter((x) => !x.done);
  const done = store.tasks.filter((x) => x.done);
  const addTask = () => router.push('/tasks/new');

  function confirmDelete() {
    const task = deleting;
    setDeleting(undefined);
    if (task) void store.remove(task);
  }

  const rowHandlers = {
    busy: store.busy,
    onToggle: (task: Task) => void store.toggle(task),
    onOpen: (task: Task) => router.push(`/tasks/${task.id}`),
    onEdit: (task: Task) => router.push(`/tasks/${task.id}/edit`),
    onDelete: setDeleting,
  };

  let body;
  if (store.status === 'loading') {
    body = (
      <View style={styles.center}>
        <ActivityIndicator color={palette.primary} accessibilityLabel={t('common.loading')} />
      </View>
    );
  } else if (store.status === 'error') {
    body = (
      <View style={styles.center}>
        <Text accessibilityRole="alert" style={styles.errorText}>
          {t(store.error ?? 'errors.GENERIC')}
        </Text>
        <Button variant="secondary" onPress={() => void store.load()}>
          {t('common.retry')}
        </Button>
      </View>
    );
  } else if (store.tasks.length === 0) {
    body = (
      <View style={styles.center}>
        <Text style={styles.empty}>{t('tasks.empty')}</Text>
        <Button onPress={addTask} icon={(color) => <PlusIcon color={color} size={20} />}>
          {t('tasks.addTask')}
        </Button>
      </View>
    );
  } else {
    body = (
      <>
        <ScrollView contentContainerStyle={styles.list}>
          {todo.length > 0 && <TaskGroup tasks={todo} {...rowHandlers} />}
          {done.length > 0 && (
            <View style={styles.doneSection}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                {t('tasks.doneSection')}
              </Text>
              <TaskGroup tasks={done} {...rowHandlers} />
            </View>
          )}
        </ScrollView>
        <View style={styles.footer}>
          <Button onPress={addTask} icon={(color) => <PlusIcon color={color} size={20} />}>
            {t('tasks.addTask')}
          </Button>
        </View>
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('tasks.title')}
          </Text>
          {store.status === 'ready' && store.tasks.length > 0 && (
            <Text style={styles.subtitle}>{t('tasks.remaining', { count: todo.length })}</Text>
          )}
          {store.realtime === 'reconnecting' && (
            <View style={styles.notice}>
              <ReconnectingNotice />
            </View>
          )}
        </View>
        <SettingsMenu onLogout={store.logout} />
      </View>

      {body}

      <ConfirmDeleteSheet visible={deleting !== undefined} onConfirm={confirmDelete} onCancel={() => setDeleting(undefined)} />
    </SafeAreaView>
  );
}

type RowHandlers = {
  busy: ReadonlySet<string>;
  onToggle: (task: Task) => void;
  onOpen: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
};

/** Satu kelompok tugas dalam kartu, dipisah garis. */
function TaskGroup({ tasks, ...handlers }: RowHandlers & { tasks: Task[] }) {
  return (
    <View style={styles.card}>
      {tasks.map((task, index) => (
        <TaskRow key={task.id} task={task} first={index === 0} {...handlers} />
      ))}
    </View>
  );
}

function TaskRow({ task, first, busy, onToggle, onOpen, onEdit, onDelete }: RowHandlers & { task: Task; first: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.row, !first && styles.rowDivider]}>
      <TaskCheckbox label={task.title} checked={task.done} disabled={busy.has(task.id)} onPress={() => onToggle(task)} />
      <Pressable
        accessibilityRole="link"
        onPress={() => onOpen(task)}
        style={({ pressed }) => [styles.rowTitle, pressed && styles.pressed]}
      >
        <Text style={[styles.rowText, task.done && styles.rowTextDone]}>{task.title}</Text>
      </Pressable>
      <IconButton label={t('tasks.editItem', { title: task.title })} onPress={() => onEdit(task)}>
        <PencilIcon color={palette.muted} size={22} />
      </IconButton>
      <IconButton label={t('tasks.deleteItem', { title: task.title })} onPress={() => onDelete(task)}>
        <TrashIcon color={palette.muted} size={22} />
      </IconButton>
    </View>
  );
}

function IconButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.iconPressed]}
    >
      {children}
    </Pressable>
  );
}

/** Menu Pengaturan; di Rilis 1 isinya hanya Keluar (R2 menambah Tema dan Bahasa). */
function SettingsMenu({ onLogout }: { onLogout: () => Promise<void> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function logout() {
    setLeaving(true);
    await onLogout();
    setOpen(false);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('tasks.settings')}
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={styles.menuButton}
      >
        <MoreIcon color={palette.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel={t('tasks.cancel')} onPress={() => setOpen(false)}>
          <SafeAreaView edges={['top']}>
            <View style={styles.menu} accessibilityRole="menu" accessibilityLabel={t('tasks.settings')}>
              <Text style={styles.menuTitle}>{t('tasks.settings')}</Text>
              <Pressable
                accessibilityRole="menuitem"
                accessibilityState={{ disabled: leaving, busy: leaving }}
                disabled={leaving}
                onPress={logout}
                style={({ pressed }) => [styles.menuItem, pressed && styles.menuPressed]}
              >
                <Text style={styles.menuItemText}>{t('tasks.logout')}</Text>
                {leaving && <ActivityIndicator color={palette.muted} />}
              </Pressable>
            </View>
          </SafeAreaView>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  },
  headerText: { flex: 1, gap: space.xs },
  title: { fontSize: 30, fontWeight: '700', color: palette.foreground, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: palette.muted },
  notice: { marginTop: space.sm },
  menuButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.lg },
  errorText: { fontSize: 15, color: palette.danger, textAlign: 'center' },
  empty: { fontSize: 16, color: palette.muted },
  list: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.lg },
  doneSection: { marginTop: space.lg, gap: space.sm + 4 },
  sectionTitle: { paddingHorizontal: space.xs, fontSize: 14, fontWeight: '600', color: palette.muted },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingLeft: space.md, paddingRight: space.xs },
  rowDivider: { borderTopWidth: 1, borderTopColor: palette.border },
  rowTitle: { flex: 1, minHeight: 44, justifyContent: 'center', paddingVertical: space.sm, paddingLeft: space.xs },
  rowText: { fontSize: 16, color: palette.foreground },
  rowTextDone: { color: palette.muted, textDecorationLine: 'line-through' },
  pressed: { opacity: 0.6 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control },
  iconPressed: { backgroundColor: palette.background },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md },
  backdrop: { flex: 1, backgroundColor: 'rgba(20, 22, 27, 0.15)' },
  menu: {
    alignSelf: 'flex-end',
    minWidth: 200,
    marginTop: space.xl + space.lg,
    marginRight: space.lg,
    paddingVertical: space.sm,
    backgroundColor: palette.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: palette.border,
  },
  menuTitle: { paddingHorizontal: space.md, paddingVertical: space.sm, fontSize: 13, color: palette.muted },
  menuItem: {
    minHeight: 44,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuItemText: { fontSize: 16, color: palette.foreground },
  menuPressed: { backgroundColor: palette.background },
});
