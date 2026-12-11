import { renderMail } from './mail.templates.js';

describe('renderMail', () => {
  it('membuat email verifikasi berbahasa Indonesia', () => {
    const mail = renderMail({ type: 'verify-email', to: 'a@b.c', code: '012345', lang: 'id' });
    expect(mail.subject).toBe('Kode verifikasi App Todo');
    expect(mail.text).toContain('012345');
    expect(mail.text).toContain('10 menit');
    expect(mail.html).toContain('012345');
  });

  it('membuat email verifikasi berbahasa Inggris', () => {
    const mail = renderMail({ type: 'verify-email', to: 'a@b.c', code: '987654', lang: 'en' });
    expect(mail.subject).toBe('Your App Todo verification code');
    expect(mail.text).toContain('987654');
    expect(mail.text).toContain('10 minutes');
  });

  it('membuat email kode reset password dalam kedua bahasa', () => {
    const id = renderMail({ type: 'reset-password', to: 'a@b.c', code: '246810', lang: 'id' });
    expect(id.subject).toBe('Kode reset password App Todo');
    expect(id.text).toContain('246810');
    expect(id.html).toContain('246810');

    const en = renderMail({ type: 'reset-password', to: 'a@b.c', code: '135791', lang: 'en' });
    expect(en.subject).toBe('Your App Todo password reset code');
    expect(en.text).toContain('10 minutes');
  });
});
