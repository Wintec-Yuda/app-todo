import Link from 'next/link';
import type { ReactNode } from 'react';

/** Kerangka layar akun: satu kolom di tengah halaman, sama dengan form mobile (docs/ui-ux.md). */
export function AuthScreen({
  title,
  description,
  logo,
  children,
}: {
  title: string;
  description?: ReactNode;
  logo?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[400px] flex-col px-6 pt-16 pb-8 sm:pt-24">
      {logo}
      <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
      {description && <p className="mt-4 leading-relaxed text-muted">{description}</p>}
      <div className="mt-8 flex flex-col gap-4">{children}</div>
    </main>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="rounded font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
      {children}
    </Link>
  );
}
