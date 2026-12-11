import { colors } from '@app-todo/shared';

/**
 * Warna dan ukuran dari docs/ui-ux.md. Komponen memakai nama warna (`palette.primary`),
 * bukan kode warna langsung. Rilis 1 hanya tema terang; gelap di sesi 14.
 */
export const palette = colors.light;

export const radius = { control: 12, card: 16 } as const;

/** Jarak kelipatan 4. */
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/** Tinggi tombol dan input; minimal 44 di mobile (docs/ui-ux.md). */
export const CONTROL_HEIGHT = 48;
