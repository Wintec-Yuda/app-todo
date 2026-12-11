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
});
