'use client';

import { type TaskFormInput, type TaskFormValues, taskFormSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from './button';
import { TextField } from './fields';

/**
 * Form Ubah judul (docs/ui-ux.md, Validasi form): error muncul setelah input ditinggalkan,
 * Simpan nonaktif selama judul salah atau sedang mengirim, Escape sama dengan Batal.
 * `onSave` mengembalikan `true` kalau tersimpan; kalau gagal, form tetap terbuka dengan isi user.
 */
export function TaskTitleForm({
  initial,
  hideLabel = false,
  onSave,
  onCancel,
}: {
  initial: string;
  hideLabel?: boolean;
  onSave: (title: string) => Promise<unknown>;
  onCancel: () => void;
}) {
  const t = useTranslations('tasks');
  const form = useForm<TaskFormInput, unknown, TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    mode: 'onTouched',
    defaultValues: { title: initial },
  });
  const { errors, isValid, isSubmitting } = form.formState;

  // Judul lama sudah valid, jadi Simpan langsung aktif.
  useEffect(() => {
    void form.trigger();
  }, [form]);

  const onSubmit = form.handleSubmit(async ({ title }) => {
    await onSave(title);
  });

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && !isSubmitting) onCancel();
  }

  return (
    <form onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate className="flex flex-col gap-4">
      <TextField
        label={t('titleLabel')}
        hideLabel={hideLabel}
        hint={t('titleHint')}
        error={errors.title?.message}
        autoComplete="off"
        autoFocus
        {...form.register('title')}
      />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={!isValid} loading={isSubmitting}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}

/** Status tugas di Detail. */
export function StatusBadge({ done }: { done: boolean }) {
  const t = useTranslations('tasks');
  return (
    <span className="inline-flex h-7 items-center rounded-full bg-disabled px-3 text-sm text-muted">
      {done ? t('statusDone') : t('statusTodo')}
    </span>
  );
}

/**
 * Konfirmasi hapus. Fokus mulai di Batal (pilihan yang aman), Tab berputar di dalam dialog,
 * Escape atau klik di luar sama dengan Batal, dan fokus kembali ke tombol pemanggil sesudahnya.
 */
export function ConfirmDeleteDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const t = useTranslations('tasks');
  const titleId = useId();
  const bodyId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== 'Tab') return;
    const first = confirmRef.current;
    const last = cancelRef.current;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-foreground/20 p-4 sm:items-center" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={onKeyDown}
        onClick={(event) => event.stopPropagation()}
        className="flex w-full max-w-[400px] flex-col gap-4 rounded-2xl border border-border bg-surface p-6 shadow-lg"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {t('deleteConfirmTitle')}
        </h2>
        <p id={bodyId} className="text-muted">
          {t('deleteConfirmBody')}
        </p>
        <div className="flex flex-col gap-2">
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-danger px-4 font-semibold text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
          >
            {t('delete')}
          </button>
          <Button ref={cancelRef} variant="secondary" onClick={onCancel}>
            {t('cancel')}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Pesan singkat di bawah layar untuk aksi yang gagal (docs/ui-ux.md, Kondisi). */
export function useToast(duration = 4000) {
  const [message, setMessage] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback(
    (text: string) => {
      clearTimeout(timer.current);
      setMessage(text);
      timer.current = setTimeout(() => setMessage(undefined), duration);
    },
    [duration],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  return { message, show };
}

export function Toast({ message }: { message?: string }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
      {message && (
        <p role="alert" className="max-w-[592px] rounded-xl bg-foreground px-4 py-3 text-sm text-surface shadow-lg">
          {message}
        </p>
      )}
    </div>
  );
}

/** Koneksi realtime putus (docs/ui-ux.md): tulisan kecil; setelah tersambung, data dimuat ulang. */
export function ReconnectingNotice() {
  const t = useTranslations('tasks');
  return (
    <p role="status" className="mt-2 text-sm text-muted">
      {t('reconnecting')}
    </p>
  );
}
