import { validateEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/todo',
  JWT_SECRET: 'a'.repeat(32),
  WEB_ORIGIN: 'http://localhost:3001',
};

describe('validateEnv', () => {
  it('menerima konfigurasi yang lengkap', () => {
    expect(validateEnv(valid)).toMatchObject({ ...valid, PORT: 3000 });
  });

  it('menolak kalau variabel wajib kosong', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: '' })).toThrow('JWT_SECRET wajib diisi');
    expect(() => validateEnv({ ...valid, DATABASE_URL: undefined })).toThrow('DATABASE_URL wajib diisi');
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
