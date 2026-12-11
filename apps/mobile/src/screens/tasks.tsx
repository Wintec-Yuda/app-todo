import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { MoreIcon } from '@/components/icons';
import { api, SessionExpiredError, type Task } from '@/lib/api';
import { palette, radius, space } from '@/theme';

type State = { status: 'loading' } | { status: 'ready'; tasks: Task[] } | { status: 'error' };

/**
 * Daftar tugas. Sesi 8 baru berisi pemeriksaan sesi (GET /v1/tasks), judul, dan menu
 * Pengaturan > Keluar. Isi daftar, tambah, ubah, dan hapus dibuat di sesi 9 memakai `state.tasks`.
 */
export function TasksScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      setState({ status: 'ready', tasks: await api.listTasks() });
    } catch (error) {
      // Sesi habis (refresh ditolak): kembali ke Login.
      if (error instanceof SessionExpiredError) router.replace('/login');
      else setState({ status: 'error' });
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function logout() {
    setLoggingOut(true);
    await api.logout();
    setMenuOpen(false);
    router.replace('/login');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          {t('tasks.title')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tasks.settings')}
          onPress={() => setMenuOpen(true)}
          hitSlop={8}
          style={styles.menuButton}
        >
          <MoreIcon color={palette.muted} />
        </Pressable>
      </View>

      <View style={styles.body}>
        {state.status === 'loading' && (
          <ActivityIndicator color={palette.primary} accessibilityLabel={t('common.loading')} />
        )}
        {state.status === 'error' && (
          <View style={styles.error}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {t('errors.GENERIC')}
            </Text>
            <Button variant="secondary" onPress={load}>
              {t('common.retry')}
            </Button>
          </View>
        )}
      </View>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel={t('tasks.cancel')} onPress={() => setMenuOpen(false)}>
          <SafeAreaView edges={['top']}>
            <View style={styles.menu} accessibilityRole="menu" accessibilityLabel={t('tasks.settings')}>
              <Text style={styles.menuTitle}>{t('tasks.settings')}</Text>
              <Pressable
                accessibilityRole="menuitem"
                accessibilityState={{ disabled: loggingOut, busy: loggingOut }}
                disabled={loggingOut}
                onPress={logout}
                style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}
              >
                <Text style={styles.menuItemText}>{t('tasks.logout')}</Text>
                {loggingOut && <ActivityIndicator color={palette.muted} />}
              </Pressable>
            </View>
          </SafeAreaView>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  },
  title: { fontSize: 30, fontWeight: '700', color: palette.foreground, letterSpacing: -0.5 },
  menuButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  body: { flex: 1, paddingHorizontal: space.lg, paddingTop: space.lg },
  error: { gap: space.md },
  errorText: { fontSize: 15, color: palette.danger },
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
  pressed: { backgroundColor: palette.background },
});
