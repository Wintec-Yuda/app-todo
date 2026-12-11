'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/button';
import { ChevronLeftIcon, SpinnerIcon } from '@/components/icons';
import { ConfirmDeleteDialog, ReconnectingNotice, StatusBadge, TaskTitleForm, Toast, useToast } from '@/components/task-parts';
import { SessionExpiredError, type Task, api, errorKey, isTaskGone } from '@/lib/api';
import { useRealtime } from '@/lib/realtime';

/** Berapa lama pesan "Tugas sudah dihapus" tampil sebelum kembali ke daftar. */
export const GONE_REDIRECT_MS = 1500;

type State =
  | { status: 'loading' }
  | { status: 'ready'; task: Task }
  | { status: 'error'; message: string }
  | { status: 'gone' };

/**
 * Detail tugas: judul, status, Ubah, dan Hapus (docs/ui-ux.md). Dibuka dari judul di daftar.
 * Realtime: tugas ini diubah di perangkat lain -> diambil ulang diam-diam (form Ubah yang terbuka
 * tidak ditimpa); dihapus di perangkat lain -> "Tugas sudah dihapus" lalu kembali ke daftar.
 */
export function TaskDetailScreen({ id }: { id: string }) {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /** Hapus dari layar ini sedang berjalan: event task:deleted miliknya sendiri diabaikan. */
  const deletingRef = useRef(false);

  /** Sesi habis ke Login; tugas tidak ada lagi: pesan lalu kembali ke daftar. Selain itu `false`. */
  const handleCommon = useCallback(
    (err: unknown): boolean => {
      if (err instanceof SessionExpiredError) {
        router.replace('/login');
        return true;
      }
      if (isTaskGone(err)) {
        setState({ status: 'gone' });
        return true;
      }
      return false;
    },
    [router],
  );

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      setState({ status: 'ready', task: await api.getTask(id) });
    } catch (err) {
      if (!handleCommon(err)) setState({ status: 'error', message: t(`errors.${errorKey(err)}`) });
    }
  }, [id, handleCommon, t]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Ambil ulang tanpa spinner. Gagal karena jaringan: data yang tampil dibiarkan. */
  const refetch = useCallback(async () => {
    try {
      const task = await api.getTask(id);
      setState((current) => (current.status === 'gone' ? current : { status: 'ready', task }));
    } catch (err) {
      if (!deletingRef.current) handleCommon(err);
    }
  }, [id, handleCommon]);

  const realtime = useRealtime({
    onTaskEvent: (event, taskId) => {
      if (taskId !== id || deletingRef.current) return;
      if (event === 'task:deleted') {
        setConfirming(false);
        setState({ status: 'gone' });
      } else {
        void refetch();
      }
    },
    onConnected: () => void refetch(),
    onSessionExpired: () => router.replace('/login'),
  });

  useEffect(() => {
    if (state.status !== 'gone') return;
    const timer = setTimeout(() => router.replace('/tasks'), GONE_REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [state.status, router]);

  async function rename(title: string) {
    try {
      setState({ status: 'ready', task: await api.updateTask(id, { title }) });
      setEditing(false);
    } catch (err) {
      if (!handleCommon(err)) toast.show(t('tasks.saveFailed'));
    }
  }

  async function remove() {
    setConfirming(false);
    setDeleting(true);
    deletingRef.current = true;
    try {
      await api.deleteTask(id);
      router.replace('/tasks');
    } catch (err) {
      // Sudah dihapus di perangkat lain: hasilnya sama dengan berhasil.
      if (isTaskGone(err)) {
        router.replace('/tasks');
        return;
      }
      setDeleting(false);
      deletingRef.current = false;
      if (!handleCommon(err)) toast.show(t('tasks.deleteFailed'));
    }
  }

  const back = (
    <Link
      href="/tasks"
      className="inline-flex h-11 items-center gap-1 rounded-xl pr-2 text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
    >
      <ChevronLeftIcon className="size-5" />
      {t('tasks.back')}
    </Link>
  );

  let content;
  if (state.status === 'loading') {
    content = (
      <div className="flex justify-center py-16 text-muted">
        <SpinnerIcon className="size-8" />
        <span className="sr-only">{t('common.loading')}</span>
      </div>
    );
  } else if (state.status === 'gone') {
    content = (
      <p role="alert" className="py-16 text-center text-muted">
        {t('tasks.deleted')}
      </p>
    );
  } else if (state.status === 'error') {
    content = (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p role="alert" className="text-danger">
          {state.message}
        </p>
        <Button variant="secondary" onClick={() => void load()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  } else if (editing) {
    content = (
      <section className="mt-4 flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">{t('tasks.editTitle')}</h1>
        <TaskTitleForm initial={state.task.title} onSave={rename} onCancel={() => setEditing(false)} />
      </section>
    );
  } else {
    const { task } = state;
    content = (
      <>
        <article className="mt-4 flex flex-col items-start gap-4 rounded-2xl border border-border bg-surface p-6">
          <h1 className={`text-3xl font-bold tracking-tight break-words ${task.done ? 'text-muted line-through' : ''}`}>
            {task.title}
          </h1>
          <StatusBadge done={task.done} />
        </article>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row-reverse">
          <Button onClick={() => setEditing(true)} disabled={deleting} className="sm:flex-1">
            {t('tasks.edit')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => setConfirming(true)}
            loading={deleting}
            className="text-danger! sm:flex-1"
          >
            {t('tasks.delete')}
          </Button>
        </div>
      </>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[640px] px-6 pt-12 pb-24">
      {back}
      {realtime.status === 'reconnecting' && <ReconnectingNotice />}
      {content}
      {confirming && <ConfirmDeleteDialog onConfirm={() => void remove()} onCancel={() => setConfirming(false)} />}
      <Toast message={toast.message} />
    </main>
  );
}
