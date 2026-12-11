import { i18n } from './i18n';

describe('i18n', () => {
  it('memakai bahasa id dan teks bersama dengan isian {nama}', () => {
    expect(i18n.language).toBe('id');
    expect(i18n.t('verify.description', { email: 'yuda@contoh.com' })).toBe(
      'Kode 6 angka sudah dikirim ke yuda@contoh.com.',
    );
    expect(i18n.t('validation.passwordMin')).toBe('Password minimal 8 karakter');
  });
});
