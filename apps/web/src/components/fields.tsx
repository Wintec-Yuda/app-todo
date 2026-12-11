'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { EyeIcon, EyeOffIcon } from './icons';

type InputProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string;
  /** Syarat yang tampil di bawah input sejak awal, misalnya "Minimal 8 karakter". */
  hint?: string;
  /** Kunci terjemahan pesan error (dari skema Zod). */
  error?: string;
  /** Isi tambahan di dalam kotak input, misalnya tombol tampilkan password. */
  trailing?: ReactNode;
  /** Label hanya untuk pembaca layar, misalnya saat input ubah judul ada di dalam baris daftar. */
  hideLabel?: boolean;
};

const inputBase =
  'h-12 w-full rounded-xl border bg-surface px-4 text-base text-foreground placeholder:text-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/25';

/**
 * Input dengan label, syarat, dan pesan error merah di bawahnya (docs/ui-ux.md, Validasi form).
 * Kalau ada error, pesan error menggantikan syarat.
 */
export function TextField({ label, hint, error, trailing, hideLabel = false, className = '', ...props }: InputProps) {
  const t = useTranslations();
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ? t(error) : hint;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-foreground'}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          className={`${inputBase} ${error ? 'border-danger' : 'border-input-border'} ${trailing ? 'pr-12' : ''} ${className}`}
          {...props}
        />
        {trailing}
      </div>
      {note && (
        <p id={noteId} className={`text-sm ${error ? 'text-danger' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Input password yang bisa ditampilkan. */
export function PasswordField(props: Omit<InputProps, 'type' | 'trailing'>) {
  const t = useTranslations('common');
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t('hidePassword') : t('showPassword')}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          {visible ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
        </button>
      }
    />
  );
}

/** Input kode 6 angka. */
export function CodeField(props: Omit<InputProps, 'type'>) {
  return (
    <TextField
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      className="h-14 text-center text-2xl tracking-[0.5em]"
    />
  );
}

/** Pesan dari server, ditaruh di atas tombol. */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  );
}

/** Pesan berhasil (misalnya kode baru terkirim). */
export function FormNotice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="status" className="text-sm text-muted">
      {message}
    </p>
  );
}
