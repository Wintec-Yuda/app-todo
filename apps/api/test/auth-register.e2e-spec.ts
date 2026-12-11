import type { NestExpressApplication } from '@nestjs/platform-express';
import bcrypt from 'bcryptjs';
import type { Redis } from 'ioredis';
import request from 'supertest';
import {
  CODE_MAX_ATTEMPTS,
  CODE_TTL_SECONDS,
  VerificationCodeService,
} from '../src/auth/verification-code.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { REDIS } from '../src/redis/redis.module.js';
import { createTestApp, FakeMailQueue, resetData } from './app.js';

const PASSWORD = 'rahasia123';

describe('Auth: register, verifikasi email, kirim ulang kode', () => {
  let app: NestExpressApplication;
  let mail: FakeMailQueue;
  let prisma: PrismaService;
  let redis: Redis;

  const http = () => request(app.getHttpServer());
  const register = (email: string, password = PASSWORD, lang?: string) => {
    const req = http().post('/v1/auth/register');
    if (lang) req.set('Accept-Language', lang);
    return req.send({ email, password });
  };
  const verify = (email: string, code: string, password = PASSWORD) =>
    http().post('/v1/auth/verify-email').send({ email, code, password });
  const resend = (email: string) => http().post('/v1/auth/resend-code').send({ email });
  /** Menghapus jeda 60 detik, seolah-olah waktunya sudah lewat. */
  const skipCooldown = (email: string) =>
    redis.del(VerificationCodeService.cooldownKey('verify', email));
  const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');

  beforeAll(async () => {
    mail = new FakeMailQueue();
    app = await createTestApp({ throttle: false, mailQueue: mail });
    prisma = app.get(PrismaService);
    redis = app.get<Redis>(REDIS);
  });

  beforeEach(async () => {
    mail.jobs.length = 0;
    await resetData(app);
  });

  afterAll(async () => {
    await resetData(app);
    await app.close();
  });

  describe('POST /v1/auth/register', () => {
    it('membuat akun belum terverifikasi dan menjawab { id, email }', async () => {
      const res = await register('budi@example.com').expect(201);
      expect(res.body).toEqual({ id: expect.any(String), email: 'budi@example.com' });

      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'budi@example.com' } });
      expect(user.id).toBe(res.body.id);
      expect(user.emailVerifiedAt).toBeNull();
      expect(user.passwordHash).not.toBe(PASSWORD);
      expect(await bcrypt.compare(PASSWORD, user.passwordHash!)).toBe(true);
    });

    it('menyimpan email tanpa spasi di ujung dan dalam huruf kecil', async () => {
      const res = await register('  Budi.Santoso@Example.COM ').expect(201);
      expect(res.body.email).toBe('budi.santoso@example.com');
    });

    it('memasukkan email kode 6 angka ke antrean, bahasa dari Accept-Language', async () => {
      await register('id@example.com').expect(201);
      await register('en@example.com', PASSWORD, 'en-US,en;q=0.9').expect(201);

      expect(mail.jobs).toEqual([
        { type: 'verify-email', to: 'id@example.com', code: expect.stringMatching(/^\d{6}$/), lang: 'id' },
        { type: 'verify-email', to: 'en@example.com', code: expect.stringMatching(/^\d{6}$/), lang: 'en' },
      ]);
    });

    it('menolak email yang sudah terverifikasi, juga yang hanya beda huruf besar', async () => {
      await register('ani@example.com').expect(201);
      await verify('ani@example.com', mail.lastCodeFor('ani@example.com')).expect(200);

      const res = await register('ani@example.com').expect(409);
      expect(res.body).toEqual({
        statusCode: 409,
        code: 'EMAIL_TAKEN',
        message: 'Email already registered',
        error: 'Conflict',
      });
      await register('ANI@Example.com').expect(409);
      expect(await prisma.user.count()).toBe(1);
    });

    it('register ulang akun belum terverifikasi mengganti password', async () => {
      const first = await register('citra@example.com', 'passwordlama1').expect(201);
      await skipCooldown('citra@example.com');
      const second = await register('citra@example.com', 'passwordbaru1').expect(201);
      expect(second.body.id).toBe(first.body.id);
      expect(await prisma.user.count()).toBe(1);

      const code = mail.lastCodeFor('citra@example.com');
      await verify('citra@example.com', code, 'passwordlama1').expect(401);
      await verify('citra@example.com', code, 'passwordbaru1').expect(200);
    });

    it('register ulang setelah jeda 60 detik mengganti kode; kode lama tidak berlaku', async () => {
      await register('dodi@example.com').expect(201);
      const oldCode = mail.lastCodeFor('dodi@example.com');
      await skipCooldown('dodi@example.com');
      await register('dodi@example.com').expect(201);
      const newCode = mail.lastCodeFor('dodi@example.com');

      if (oldCode !== newCode) {
        await verify('dodi@example.com', oldCode).expect(400);
      }
      await verify('dodi@example.com', newCode).expect(200);
    });

    it('register ulang dalam 60 detik tidak mengirim email baru; kode lama tetap berlaku', async () => {
      await register('eka@example.com').expect(201);
      await register('eka@example.com').expect(201);
      expect(mail.countFor('eka@example.com')).toBe(1);
      await verify('eka@example.com', mail.lastCodeFor('eka@example.com')).expect(200);
    });

    it.each([
      ['kurang dari 8 karakter', 'a'.repeat(7)],
      ['lebih dari 72 karakter', 'a'.repeat(73)],
      ['berisi emoji', 'rahasia123😀'],
      ['berisi huruf non-latin', 'пароль123'],
      ['berisi huruf beraksen', 'pässwörd123'],
      ['berisi karakter kontrol', 'rahasia\n123'],
    ])('menolak password %s', async (_, password) => {
      const res = await register('fajar@example.com', password).expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.message).toEqual(expect.arrayContaining([expect.stringContaining('password')]));
      expect(await prisma.user.count()).toBe(0);
      expect(mail.jobs).toHaveLength(0);
    });

    it('menerima password tepat 8 dan 72 karakter, termasuk simbol keyboard', async () => {
      await register('gita@example.com', 'Ab1!@#$%').expect(201);
      await register('hadi@example.com', `${'a'.repeat(70)} ~`).expect(201);
    });

    it.each([
      ['email tidak valid', { email: 'bukan-email', password: PASSWORD }],
      ['email kosong', { email: '', password: PASSWORD }],
      ['tanpa password', { email: 'a@example.com' }],
      ['field yang tidak dikenal', { email: 'a@example.com', password: PASSWORD, admin: true }],
    ])('menolak %s', async (_, body) => {
      const res = await http().post('/v1/auth/register').send(body).expect(400);
      expect(res.body).toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR', error: 'Bad Request' });
    });

    it('tidak pernah mengirim password atau hash di response', async () => {
      const res = await register('indah@example.com').expect(201);
      expect(JSON.stringify(res.body)).not.toMatch(/password|\$2[aby]\$/i);
    });
  });

  describe('Kode verifikasi di Redis', () => {
    it('disimpan sebagai hash, berlaku 10 menit, dengan jeda kirim ulang 60 detik', async () => {
      await register('joko@example.com').expect(201);
      const code = mail.lastCodeFor('joko@example.com');
      const key = VerificationCodeService.codeKey('verify', 'joko@example.com');

      const stored = await redis.hgetall(key);
      expect(stored.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(JSON.stringify(stored)).not.toContain(code);

      const ttl = await redis.ttl(key);
      expect(ttl).toBeGreaterThan(CODE_TTL_SECONDS - 5);
      expect(ttl).toBeLessThanOrEqual(CODE_TTL_SECONDS);
      const cooldown = await redis.ttl(VerificationCodeService.cooldownKey('verify', 'joko@example.com'));
      expect(cooldown).toBeGreaterThan(55);
      expect(cooldown).toBeLessThanOrEqual(60);
    });
  });

  describe('POST /v1/auth/verify-email', () => {
    beforeEach(async () => {
      await register('kiki@example.com').expect(201);
    });

    it('kode dan password benar: akun terverifikasi', async () => {
      const res = await verify('kiki@example.com', mail.lastCodeFor('kiki@example.com')).expect(200);
      expect(res.body).toEqual({ user: { id: expect.any(String), email: 'kiki@example.com' } });

      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'kiki@example.com' } });
      expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    });

    it('email dinormalkan juga saat verifikasi', async () => {
      await verify('  KIKI@example.com ', mail.lastCodeFor('kiki@example.com')).expect(200);
    });

    it('kode hanya bisa dipakai sekali', async () => {
      const code = mail.lastCodeFor('kiki@example.com');
      await verify('kiki@example.com', code).expect(200);
      const res = await verify('kiki@example.com', code).expect(400);
      expect(res.body.code).toBe('INVALID_CODE');
    });

    it('menolak kode salah', async () => {
      const code = mail.lastCodeFor('kiki@example.com');
      const res = await verify('kiki@example.com', wrongCode(code)).expect(400);
      expect(res.body).toEqual({
        statusCode: 400,
        code: 'INVALID_CODE',
        message: 'Invalid or expired code',
        error: 'Bad Request',
      });
    });

    it('setelah 5 kali salah, kode hangus walau kemudian benar', async () => {
      const code = mail.lastCodeFor('kiki@example.com');
      for (let i = 0; i < CODE_MAX_ATTEMPTS - 1; i++) {
        await verify('kiki@example.com', wrongCode(code)).expect(400);
      }
      // Salah ke-4 belum menghanguskan kode.
      expect(await redis.exists(VerificationCodeService.codeKey('verify', 'kiki@example.com'))).toBe(1);
      await verify('kiki@example.com', wrongCode(code)).expect(400);

      const res = await verify('kiki@example.com', code).expect(400);
      expect(res.body.code).toBe('INVALID_CODE');

      // Kode baru bisa diminta dan dipakai.
      await skipCooldown('kiki@example.com');
      await resend('kiki@example.com').expect(204);
      await verify('kiki@example.com', mail.lastCodeFor('kiki@example.com')).expect(200);
    });

    it('menolak kode yang sudah kedaluwarsa', async () => {
      const code = mail.lastCodeFor('kiki@example.com');
      await redis.pexpire(VerificationCodeService.codeKey('verify', 'kiki@example.com'), 1);
      await new Promise((r) => setTimeout(r, 20));
      const res = await verify('kiki@example.com', code).expect(400);
      expect(res.body.code).toBe('INVALID_CODE');
    });

    it('menolak password yang berbeda dari saat register, tanpa menghanguskan kode', async () => {
      const code = mail.lastCodeFor('kiki@example.com');
      const res = await verify('kiki@example.com', code, 'passwordlain1').expect(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
      await verify('kiki@example.com', code).expect(200);
    });

    it('menolak kode reset password sebagai kode verifikasi', async () => {
      const codes = app.get(VerificationCodeService);
      await redis.del(VerificationCodeService.codeKey('verify', 'kiki@example.com'));
      const resetCode = await codes.issue('reset', 'kiki@example.com');
      expect(resetCode).toMatch(/^\d{6}$/);
      const res = await verify('kiki@example.com', resetCode!).expect(400);
      expect(res.body.code).toBe('INVALID_CODE');
    });

    it('menjawab INVALID_CODE untuk email yang tidak terdaftar', async () => {
      const res = await verify('tidakada@example.com', '123456').expect(400);
      expect(res.body.code).toBe('INVALID_CODE');
    });

    it.each([
      ['kode bukan 6 angka', { email: 'kiki@example.com', code: '12345', password: PASSWORD }],
      ['kode berisi huruf', { email: 'kiki@example.com', code: '12345a', password: PASSWORD }],
      ['tanpa password', { email: 'kiki@example.com', code: '123456' }],
      ['field yang tidak dikenal', { email: 'kiki@example.com', code: '123456', password: PASSWORD, x: 1 }],
    ])('menolak %s', async (_, body) => {
      const res = await http().post('/v1/auth/verify-email').send(body).expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /v1/auth/resend-code', () => {
    it('menjawab 204 tanpa mengirim email untuk email yang tidak terdaftar', async () => {
      const res = await resend('tidakada@example.com').expect(204);
      expect(res.body).toEqual({});
      expect(mail.jobs).toHaveLength(0);
    });

    it('tidak mengirim kode baru sebelum 60 detik', async () => {
      await register('lina@example.com').expect(201);
      await resend('lina@example.com').expect(204);
      expect(mail.countFor('lina@example.com')).toBe(1);
    });

    it('setelah 60 detik mengirim kode baru, dengan bahasa dari Accept-Language', async () => {
      await register('lina@example.com').expect(201);
      await skipCooldown('lina@example.com');
      await http()
        .post('/v1/auth/resend-code')
        .set('Accept-Language', 'en')
        .send({ email: 'LINA@example.com' })
        .expect(204);
      expect(mail.countFor('lina@example.com')).toBe(2);
      expect(mail.jobs.at(-1)?.lang).toBe('en');
      await verify('lina@example.com', mail.lastCodeFor('lina@example.com')).expect(200);
    });

    it('tidak mengirim kode untuk akun yang sudah terverifikasi', async () => {
      await register('mira@example.com').expect(201);
      await verify('mira@example.com', mail.lastCodeFor('mira@example.com')).expect(200);
      await skipCooldown('mira@example.com');
      await resend('mira@example.com').expect(204);
      expect(mail.countFor('mira@example.com')).toBe(1);
    });
  });
});
