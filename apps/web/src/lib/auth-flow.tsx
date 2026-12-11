'use client';

import { createContext, type ReactNode, useContext, useMemo, useRef, useState } from 'react';

/**
 * Data yang dibawa antarlayar akun: email dan password (Register/Login -> Verifikasi kode),
 * email (Lupa password -> Kode reset), dan resetToken (Kode reset -> Password baru).
 *
 * Disimpan di memori saja, tidak di localStorage atau sessionStorage, supaya password tidak
 * tertinggal di browser. Kalau halaman dimuat ulang, datanya hilang dan user kembali ke awal alur.
 */
export interface AuthFlow {
  email?: string;
  password?: string;
  resetToken?: string;
  /** Pesan sekali tampil di Login sesudah password diganti. */
  passwordChanged?: boolean;
}

interface AuthFlowContext {
  flow: AuthFlow;
  setFlow: (next: AuthFlow) => void;
}

const Context = createContext<AuthFlowContext | undefined>(undefined);

export function AuthFlowProvider({ children, initial = {} }: { children: ReactNode; initial?: AuthFlow }) {
  const [flow, setFlow] = useState<AuthFlow>(initial);
  const value = useMemo(() => ({ flow, setFlow }), [flow]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuthFlow(): AuthFlowContext {
  const value = useContext(Context);
  if (!value) throw new Error('useAuthFlow harus dipakai di dalam AuthFlowProvider');
  return value;
}

/**
 * Nilai flow saat layar pertama kali dibuka. Dipakai layar yang mengosongkan flow sesudah berhasil,
 * supaya layar itu tidak menganggap datanya hilang lalu mengalihkan user.
 */
export function useInitialFlow(): AuthFlow {
  const { flow } = useAuthFlow();
  const initial = useRef(flow);
  return initial.current;
}
