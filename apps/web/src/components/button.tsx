import type { ComponentProps } from 'react';
import { SpinnerIcon } from './icons';

type ButtonProps = ComponentProps<'button'> & {
  loading?: boolean;
  variant?: 'primary' | 'secondary';
};

/** Tombol 48 px, sudut 12 px. Saat `loading`, tombol nonaktif dan menampilkan indikator berputar. */
export function Button({ loading = false, variant = 'primary', disabled, className = '', children, ...props }: ButtonProps) {
  const off = disabled || loading;
  const look =
    variant === 'primary'
      ? 'bg-primary text-on-primary disabled:bg-disabled disabled:text-muted'
      : 'border border-border bg-surface text-foreground disabled:text-muted';
  return (
    <button
      type="button"
      disabled={off}
      aria-busy={loading || undefined}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed ${look} ${className}`}
      {...props}
    >
      {loading && <SpinnerIcon className="size-5" />}
      {children}
    </button>
  );
}
