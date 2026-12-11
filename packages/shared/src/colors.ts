/**
 * Warna tema dari docs/ui-ux.md. Komponen memakai nama warna, bukan kode warna langsung.
 * Gelap baru dipakai di Rilis 2 (sesi 14), tetapi nilainya sudah disiapkan.
 *
 * Web menyalin nilai ini ke CSS variable di apps/web/src/app/globals.css
 * (test di web memastikan keduanya sama).
 */
export const colors = {
  light: {
    background: '#F7F8FA',
    surface: '#FFFFFF',
    foreground: '#1F2937',
    muted: '#5B6472',
    primary: '#3B5BDB',
    onPrimary: '#FFFFFF',
    danger: '#C93C37',
    border: '#E5E7EC',
    inputBorder: '#8A919E',
    disabled: '#E9EBF0',
  },
  dark: {
    background: '#14161B',
    surface: '#1C1F26',
    foreground: '#E6E8EC',
    muted: '#9AA1AE',
    primary: '#8EA2FF',
    onPrimary: '#14161B',
    danger: '#F08A85',
    border: '#2A2E37',
    inputBorder: '#6B7280',
    disabled: '#2A2E37',
  },
} as const;

export type ColorScheme = keyof typeof colors;
export type ColorName = keyof (typeof colors)['light'];
