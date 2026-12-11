import { validateEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/todo',
  JWT_SECRET: 'a'.repeat(32),
  WEB_ORIGIN: 'http://localhost:3001',
  REDIS_URL: 'redis://localhost:6379',
  SMTP_HOST: 'localhost',
  MAIL_FROM: 'App Todo <no-reply@app-todo.local>',
};

describe('validateEnv', () => {
  it('menerima konfigurasi yang lengkap', () => {
    expect(validateEnv(valid)).toMatchObject({ ...valid, PORT: 3000, SMTP_PORT: 1025 });
  });

  it('menolak kalau variabel wajib kosong', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: '' })).toThrow('JWT_SECRET wajib diisi');
    expect(() => validateEnv({ ...valid, DATABASE_URL: undefined })).toThrow('DATABASE_URL wajib diisi');
    expect(() => validateEnv({ ...valid, REDIS_URL: '' })).toThrow('REDIS_URL wajib diisi');
    expect(() => validateEnv({ ...valid, SMTP_HOST: undefined })).toThrow('SMTP_HOST wajib diisi');
  });

  it('menolak REDIS_URL dan SMTP_PORT yang salah', () => {
    expect(() => validateEnv({ ...valid, REDIS_URL: 'localhost:6379' })).toThrow('REDIS_URL harus diawali');
    expect(() => validateEnv({ ...valid, SMTP_PORT: 'abc' })).toThrow('SMTP_PORT tidak valid');
  });

  it('SMTP_USER dan SMTP_PASSWORD boleh kosong', () => {
    const env = validateEnv({ ...valid, SMTP_USER: '', SMTP_PASSWORD: '' });
    expect(env.SMTP_USER).toBeUndefined();
    expect(env.SMTP_PASSWORD).toBeUndefined();
  });

  it('menolak JWT_SECRET yang terlalu pendek', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'pendek' })).toThrow('minimal 32');
  });

  it('tidak menampilkan isi secret di pesan error', () => {
    try {
      validateEnv({ ...valid, JWT_SECRET: 'rahasia-pendek' });
    } catch (e) {
      expect((e as Error).message).not.toContain('rahasia-pendek');
    }
  });
});
