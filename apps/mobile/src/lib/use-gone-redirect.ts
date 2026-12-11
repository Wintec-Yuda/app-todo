import { useRouter } from 'expo-router';
import { useEffect } from 'react';

/** Berapa lama pesan "Tugas sudah dihapus" tampil sebelum kembali ke daftar (sama dengan web). */
export const GONE_REDIRECT_MS = 1500;

/** Tugas yang dibuka dihapus di perangkat lain: setelah pesan tampil sebentar, kembali ke daftar. */
export function useGoneRedirect(gone: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => router.dismissTo('/tasks'), GONE_REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [gone, router]);
}
