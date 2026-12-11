'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/button';
import { SpinnerIcon } from '@/components/icons';
import { SessionExpiredError, api, errorKey } from '@/lib/api';

type Status = 'loading' | 'ready' | 'error';

/**
 * Daftar tugas. Di sesi 5 baru berisi pemeriksaan sesi dan menu Pengaturan (Logout);
 * isi daftar tugas dibuat di sesi 6.
 */
export function TasksScreen() {
  const t = useTranslations();
  const router = useRouter();
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      await api.listTasks();
      setStatus('ready');
    } catch (err) {
      // Tidak ada sesi atau sesi habis: kembali ke Login.
      if (err instanceof SessionExpiredError) {
        router.replace('/login');
        return;
      }
      setError(t(`errors.${errorKey(err)}`));
      setStatus('error');
    }
  }, [router, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (status === 'loading') {
    return (
      <main className="flex min-h-screen items-center justify-center text-muted">
        <SpinnerIcon className="size-8" />
        <span className="sr-only">{t('common.loading')}</span>
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-[640px] flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="text-danger">
          {error}
        </p>
        <Button variant="secondary" onClick={() => void load()}>
          {t('common.retry')}
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[640px] px-6 pt-16 pb-8">
      <header className="flex items-start justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t('tasks.title')}</h1>
        <SettingsMenu />
      </header>
    </main>
  );
}

/** Menu Pengaturan; di Rilis 1 isinya hanya Logout (R2 menambah Tema dan Bahasa). */
function SettingsMenu() {
  const t = useTranslations('tasks');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Tutup menu saat klik di luar atau menekan Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function logout() {
    setLeaving(true);
    try {
      await api.logout();
    } catch {
      // Logout di API selalu 204; kalau server tidak bisa dihubungi, user tetap dibawa ke Login.
    }
    router.replace('/login');
  }

  return (
    <div ref={ref} className="relative">
      <Button
        variant="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="font-normal"
      >
        {t('settings')}
      </Button>
      {open && (
        <div role="menu" className="absolute right-0 z-10 mt-2 min-w-40 rounded-2xl border border-border bg-surface p-2 shadow-sm">
          <button
            type="button"
            role="menuitem"
            disabled={leaving}
            onClick={() => void logout()}
            className="flex h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-danger hover:bg-background disabled:opacity-60"
          >
            {leaving && <SpinnerIcon className="size-4" />}
            {t('logout')}
          </button>
        </div>
      )}
    </div>
  );
}
