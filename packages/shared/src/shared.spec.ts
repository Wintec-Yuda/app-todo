import { colors, messages } from './index';
import {
  codeSchema,
  emailSchema,
  loginSchema,
  newPasswordSchema,
  PASSWORD_MAX,
  PASSWORD_MIN,
  TITLE_MAX,
  taskTitleSchema,
} from './validation';

/** Semua kunci dalam bentuk "a.b.c", supaya dua file terjemahan bisa dibandingkan. */
function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

function firstError(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.success ? undefined : result.error?.issues[0]?.message;
}

describe('validasi', () => {
  it('email dirapikan: spasi di ujung dibuang dan dijadikan huruf kecil', () => {
    expect(emailSchema.parse('  Yuda@Contoh.COM ')).toBe('yuda@contoh.com');
  });

  it('email kosong dan email salah ditolak dengan pesan yang berbeda', () => {
    expect(firstError(emailSchema.safeParse('   '))).toBe('validation.emailRequired');
    expect(firstError(emailSchema.safeParse('bukan-email'))).toBe('validation.emailInvalid');
    expect(firstError(emailSchema.safeParse(`${'a'.repeat(250)}@x.com`))).toBe('validation.emailInvalid');
  });

  it('password baru 8 sampai 72 karakter', () => {
    expect(firstError(newPasswordSchema.safeParse('a'.repeat(PASSWORD_MIN - 1)))).toBe('validation.passwordMin');
    expect(newPasswordSchema.safeParse('a'.repeat(PASSWORD_MIN)).success).toBe(true);
    expect(newPasswordSchema.safeParse('a'.repeat(PASSWORD_MAX)).success).toBe(true);
    expect(firstError(newPasswordSchema.safeParse('a'.repeat(PASSWORD_MAX + 1)))).toBe('validation.passwordMax');
  });

  it('password dengan emoji atau huruf non-latin ditolak; spasi dan simbol boleh', () => {
    expect(firstError(newPasswordSchema.safeParse('rahasia😀123'))).toBe('validation.passwordChars');
    expect(firstError(newPasswordSchema.safeParse('пароль1234'))).toBe('validation.passwordChars');
    expect(newPasswordSchema.safeParse('kata sandi !@#$%^&*()').success).toBe(true);
  });

  it('password login cukup tidak kosong (aturan panjang hanya untuk password baru)', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(firstError(loginSchema.safeParse({ email: 'a@b.co', password: '' }))).toBe('validation.passwordRequired');
  });

  it('kode harus tepat 6 angka', () => {
    expect(codeSchema.safeParse('482915').success).toBe(true);
    for (const bad of ['', '12345', '1234567', '12a456', ' 12345']) {
      expect(firstError(codeSchema.safeParse(bad))).toBe('validation.codeFormat');
    }
  });
});

describe('validasi judul tugas', () => {
  it('spasi di ujung dibuang', () => {
    expect(taskTitleSchema.parse('  Beli sabun  ')).toBe('Beli sabun');
  });

  it('kosong atau spasi saja ditolak', () => {
    expect(firstError(taskTitleSchema.safeParse(''))).toBe('validation.titleRequired');
    expect(firstError(taskTitleSchema.safeParse('    '))).toBe('validation.titleRequired');
  });

  it('maksimal 100 karakter sesudah spasi di ujung dibuang', () => {
    expect(taskTitleSchema.safeParse('a'.repeat(TITLE_MAX)).success).toBe(true);
    expect(taskTitleSchema.safeParse(` ${'a'.repeat(TITLE_MAX)} `).success).toBe(true);
    expect(firstError(taskTitleSchema.safeParse('a'.repeat(TITLE_MAX + 1)))).toBe('validation.titleMax');
  });
});

describe('teks terjemahan', () => {
  it('id.json dan en.json punya kunci yang sama', () => {
    expect(keys(messages.en).sort()).toEqual(keys(messages.id).sort());
  });

  it('setiap pesan validasi dari skema ada di file terjemahan', () => {
    const all = new Set(keys(messages.id));
    const used = [
      'validation.emailRequired',
      'validation.emailInvalid',
      'validation.passwordRequired',
      'validation.passwordMin',
      'validation.passwordMax',
      'validation.passwordChars',
      'validation.codeFormat',
      'validation.titleRequired',
      'validation.titleMax',
    ];
    for (const key of used) expect(all.has(key)).toBe(true);
  });
});

describe('warna', () => {
  it('tema terang dan gelap punya nama warna yang sama', () => {
    expect(Object.keys(colors.dark).sort()).toEqual(Object.keys(colors.light).sort());
  });
});
