import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { hasStoredSession } from '@/lib/api';
import { palette } from '@/theme';

/**
 * Saat aplikasi dibuka: ada token tersimpan -> Daftar tugas (yang memeriksa sesinya ke API dan
 * kembali ke Login kalau sesi habis); tidak ada -> Login (docs/ui-ux.md, Alur).
 */
export function StartScreen() {
  const [target, setTarget] = useState<'/tasks' | '/login'>();

  useEffect(() => {
    let active = true;
    hasStoredSession()
      .catch(() => false)
      .then((signedIn) => {
        if (active) setTarget(signedIn ? '/tasks' : '/login');
      });
    return () => {
      active = false;
    };
  }, []);

  if (target) return <Redirect href={target} />;
  return (
    <View style={styles.center}>
      <ActivityIndicator color={palette.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.background },
});
