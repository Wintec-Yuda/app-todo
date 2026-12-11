import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { TasksToast } from '@/components/task-parts';
import { TasksProvider } from '@/lib/tasks-store';
import { palette } from '@/theme';

/** Semua layar tugas memakai satu daftar dan satu koneksi realtime (TasksProvider). */
export default function TasksLayout() {
  return (
    <TasksProvider>
      <View style={styles.flex}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }} />
        <TasksToast />
      </View>
    </TasksProvider>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
