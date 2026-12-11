import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Redis } from 'ioredis';
import request, { type Response } from 'supertest';
import { AccessTokenGuard, type AuthUser, CurrentUser } from '../src/auth/access-token.guard.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { RESET_TOKEN_TTL_SECONDS, ResetTokenService } from '../src/auth/reset-token.service.js';
import { hashToken, REFRESH_REUSE_GRACE_MS } from '../src/auth/token.service.js';
import {
  CODE_MAX_ATTEMPTS,
  VerificationCodeService,
} from '../src/auth/verification-code.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { REDIS } from '../src/redis/redis.module.js';
import { createTestApp, FakeMailQueue, resetData } from './app.js';

const PASSWORD = 'rahasia123';
const NEW_PASSWORD = 'passwordBaru!9';

/** Endpoint khusus test, pengganti endpoint "Perlu token" yang baru dibuat di sesi 4. */
@Controller('test-protected')
class ProtectedController {
  @Get()
  @UseGuards(AccessTokenGuard)
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}

@Module({ imports: [AuthModule], controllers: [ProtectedController] })
class ProtectedTestModule {}

interface Cookie {
  value: string;
  attributes: string;
}

/** Cookie dari header Set-Cookie: nilainya dan atributnya (huruf kecil). */
function cookies(res: Response): Record<string, Cookie> {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const result: Record<string, Cookie> = {};
  for (const line of raw ?? []) {
    const [pair, ...attrs] = line.split(';');
    const [name, ...value] = pair.split('=');
    result[name.trim()] = { value: value.join('='), attributes: attrs.join(';').toLowerCase() };
  }
  return result;
}

describe('Auth: login, token, refresh, logout, lupa password', () => {
  let app: NestExpressApplication;
  let mail: FakeMailQueue;
  let prisma: PrismaService;
  let redis: Redis;
  let jwt: JwtService;

  const http = () => request(app.getHttpServer());
  const mobile = (req: request.Test) => req.set('X-Client', 'mobile');

  const register = (email: string, password = PASSWORD) =>
    http().post('/v1/auth/register').send({ email, password });
  const login = (email: string, password = PASSWORD) =>
    http().post('/v1/auth/login').send({ email, password });
  const loginMobile = (email: string, password = PASSWORD) =>
    mobile(http().post('/v1/auth/login')).send({ email, password });
  const refreshMobile = (refreshToken: string) =>
    mobile(http().post('/v1/auth/refresh')).send({ refreshToken });
  const logoutMobile = (refreshToken: string) =>
    mobile(http().post('/v1/auth/logout')).send({ refreshToken });
  const forgot = (email: string) => http().post('/v1/auth/forgot-password').send({ email });
  const verifyResetCode = (email: string, code: string) =>
    http().post('/v1/auth/verify-reset-code').send({ email, code });
  const resetPassword = (resetToken: string, newPassword = NEW_PASSWORD) =>
    http().post('/v1/auth/reset-password').send({ resetToken, newPassword });
  const protectedBearer = (accessToken: string) =>
    http().get('/v1/test-protected').set('Authorization', `Bearer ${accessToken}`);

  const skipCooldown = (purpose: 'verify' | 'reset', email: string) =>
    redis.del(VerificationCodeService.cooldownKey(purpose, email));
  const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');

  /** Akun terverifikasi; mengembalikan token mobile dari verifikasi email. */
  async function verifiedUser(email: string, password = PASSWORD) {
    await register(email, password).expect(201);
    const res = await mobile(http().post('/v1/auth/verify-email'))
      .send({ email, code: mail.lastCodeFor(email, 'verify-email'), password })
      .expect(200);
    return res.body as { accessToken: string; refreshToken: string; user: { id: string; email: string } };
  }

  /** Lupa password sampai mendapat resetToken. */
  async function getResetToken(email: string): Promise<string> {
    await forgot(email).expect(204);
    const res = await verifyResetCode(email, mail.lastCodeFor(email, 'reset-password')).expect(200);
    return res.body.resetToken;
  }

  /** Membuat refresh token terlihat sudah ditukar sekian milidetik lalu. */
  const markRotatedAgo = (refreshToken: string, ms: number) =>
    prisma.refreshToken.update({
      where: { tokenHash: hashToken(refreshToken) },
      data: { revokedAt: new Date(Date.now() - ms) },
    });

  beforeAll(async () => {
    mail = new FakeMailQueue();
    app = await createTestApp({ throttle: false, mailQueue: mail, imports: [ProtectedTestModule] });
    prisma = app.get(PrismaService);
    redis = app.get<Redis>(REDIS);
    jwt = app.get(JwtService);
  });

  beforeEach(async () => {
    mail.jobs.length = 0;
    await resetData(app);
  });

  afterAll(async () => {
    await resetData(app);
    await app.close();
  });

  describe('POST /v1/auth/login', () => {
    it('web: menjawab { user } dan menyimpan token di cookie httpOnly', async () => {
      const { user } = await verifiedUser('ani@example.com');
      const res = await login('ani@example.com').expect(200);
      expect(res.body).toEqual({ user: { id: user.id, email: 'ani@example.com' } });

      const c = cookies(res);
      expect(c.access_token.value).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
      expect(c.access_token.attributes).toContain('httponly');
      expect(c.access_token.attributes).toContain('samesite=lax');
      expect(c.access_token.attributes).toContain('path=/;');
      expect(c.access_token.attributes).toContain('max-age=900');
      // WEB_ORIGIN http lokal: tanpa Secure, supaya cookie tetap terkirim.
      expect(c.access_token.attributes).not.toContain('secure');

      expect(c.refresh_token.value).toMatch(/^[\w-]{43}$/);
      expect(c.refresh_token.attributes).toContain('httponly');
      expect(c.refresh_token.attributes).toContain('path=/v1/auth');
      expect(c.refresh_token.attributes).toContain(`max-age=${7 * 24 * 60 * 60}`);
    });

    it('mobile: menjawab kedua token di body, tanpa cookie', async () => {
      const { user } = await verifiedUser('budi@example.com');
      const res = await loginMobile('budi@example.com').expect(200);
      expect(res.body).toEqual({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        user: { id: user.id, email: 'budi@example.com' },
      });
      expect(res.headers['set-cookie']).toBeUndefined();
      await protectedBearer(res.body.accessToken).expect(200, { id: user.id });
    });

    it('email yang hanya beda huruf besar dianggap sama', async () => {
      await verifiedUser('citra@example.com');
      await login('  CITRA@Example.com ').expect(200);
    });

    it('menyimpan hanya hash refresh token, dengan family baru di tiap login', async () => {
      await verifiedUser('dodi@example.com');
      const a = await loginMobile('dodi@example.com').expect(200);
      const b = await loginMobile('dodi@example.com').expect(200);

      const row = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(a.body.refreshToken) },
      });
      expect(row.tokenHash).not.toBe(a.body.refreshToken);
      const days = (row.expiresAt.getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(6.99);
      expect(days).toBeLessThanOrEqual(7);

      const other = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(b.body.refreshToken) },
      });
      expect(other.familyId).not.toBe(row.familyId);
    });

    it('password salah dan email tidak terdaftar dijawab sama', async () => {
      await verifiedUser('eka@example.com');
      const wrong = await login('eka@example.com', 'passwordsalah').expect(401);
      const unknown = await login('tidakada@example.com').expect(401);
      const expected = {
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
        error: 'Unauthorized',
      };
      expect(wrong.body).toEqual(expected);
      expect(unknown.body).toEqual(expected);
      expect(wrong.headers['set-cookie']).toBeUndefined();
    });

    it('belum terverifikasi dengan password benar: EMAIL_NOT_VERIFIED dan kode baru dikirim', async () => {
      await register('fajar@example.com').expect(201);
      const firstCode = mail.lastCodeFor('fajar@example.com');

      // Masih dalam jeda 60 detik: tidak ada email baru, kode lama tetap berlaku.
      const res = await login('fajar@example.com').expect(403);
      expect(res.body).toEqual({
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email has not been verified',
        error: 'Forbidden',
      });
      expect(mail.countFor('fajar@example.com')).toBe(1);

      await skipCooldown('verify', 'fajar@example.com');
      await http()
        .post('/v1/auth/login')
        .set('Accept-Language', 'en')
        .send({ email: 'fajar@example.com', password: PASSWORD })
        .expect(403);
      expect(mail.countFor('fajar@example.com', 'verify-email')).toBe(2);
      expect(mail.jobs.at(-1)?.lang).toBe('en');

      const newCode = mail.lastCodeFor('fajar@example.com');
      if (newCode !== firstCode) {
        await http()
          .post('/v1/auth/verify-email')
          .send({ email: 'fajar@example.com', code: firstCode, password: PASSWORD })
          .expect(400);
      }
      await http()
        .post('/v1/auth/verify-email')
        .send({ email: 'fajar@example.com', code: newCode, password: PASSWORD })
        .expect(200);
      await login('fajar@example.com').expect(200);
    });

    it('belum terverifikasi dengan password salah: dijawab seperti login salah, tanpa kode', async () => {
      await register('gita@example.com').expect(201);
      await skipCooldown('verify', 'gita@example.com');
      const res = await login('gita@example.com', 'passwordsalah').expect(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
      expect(mail.countFor('gita@example.com')).toBe(1);
    });

    it.each([
      ['tanpa password', { email: 'a@example.com' }],
      ['password kosong', { email: 'a@example.com', password: '' }],
      ['email tidak valid', { email: 'bukan-email', password: PASSWORD }],
      ['field yang tidak dikenal', { email: 'a@example.com', password: PASSWORD, admin: true }],
    ])('menolak %s', async (_, body) => {
      const res = await http().post('/v1/auth/login').send(body).expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /v1/auth/verify-email memberi token seperti login', () => {
    it('web: cookie dan { user }', async () => {
      await register('hadi@example.com').expect(201);
      const res = await http()
        .post('/v1/auth/verify-email')
        .send({ email: 'hadi@example.com', code: mail.lastCodeFor('hadi@example.com'), password: PASSWORD })
        .expect(200);
      expect(res.body).toEqual({ user: { id: expect.any(String), email: 'hadi@example.com' } });
      const c = cookies(res);
      await http()
        .get('/v1/test-protected')
        .set('Cookie', `access_token=${c.access_token.value}`)
        .expect(200, { id: res.body.user.id });
    });

    it('mobile: token di body', async () => {
      const session = await verifiedUser('indah@example.com');
      expect(session).toEqual({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        user: { id: expect.any(String), email: 'indah@example.com' },
      });
      await refreshMobile(session.refreshToken).expect(200);
    });
  });

  describe('Access token', () => {
    it('request tanpa token ditolak', async () => {
      const res = await http().get('/v1/test-protected').expect(401);
      expect(res.body).toEqual({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Unauthorized',
        error: 'Unauthorized',
      });
    });

    it('menolak token habis, tanda tangan salah, algoritma none, dan header yang rusak', async () => {
      const { user } = await verifiedUser('joko@example.com');
      const expired = jwt.sign({ sub: user.id, exp: Math.floor(Date.now() / 1000) - 1 });
      const otherSecret = jwt.sign({ sub: user.id }, { secret: 'x'.repeat(40), expiresIn: 60 });
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const body = Buffer.from(JSON.stringify({ sub: user.id })).toString('base64url');

      await protectedBearer(expired).expect(401);
      await protectedBearer(otherSecret).expect(401);
      await protectedBearer(`${header}.${body}.`).expect(401);
      await http().get('/v1/test-protected').set('Authorization', 'Basic abc').expect(401);
      await http().get('/v1/test-protected').set('Cookie', 'access_token=bukan-token').expect(401);
    });

    it('berlaku 15 menit', async () => {
      const { accessToken } = await verifiedUser('kiki@example.com');
      const payload = jwt.decode<{ iat: number; exp: number }>(accessToken);
      expect(payload.exp - payload.iat).toBe(15 * 60);
    });
  });

  describe('POST /v1/auth/refresh', () => {
    it('access token habis bisa diperbarui dengan refresh token (mobile)', async () => {
      const { user, refreshToken } = await verifiedUser('lina@example.com');
      const expired = jwt.sign({ sub: user.id, exp: Math.floor(Date.now() / 1000) - 1 });
      await protectedBearer(expired).expect(401);

      const res = await refreshMobile(refreshToken).expect(200);
      expect(res.body).toEqual({ accessToken: expect.any(String), refreshToken: expect.any(String) });
      expect(res.body.refreshToken).not.toBe(refreshToken);
      await protectedBearer(res.body.accessToken).expect(200, { id: user.id });
    });

    it('web: refresh token dari cookie, menjawab cookie baru dan {}', async () => {
      await verifiedUser('mira@example.com');
      const loginRes = await login('mira@example.com').expect(200);
      const old = cookies(loginRes).refresh_token.value;

      const res = await http()
        .post('/v1/auth/refresh')
        .set('Cookie', `refresh_token=${old}`)
        .expect(200);
      expect(res.body).toEqual({});
      const c = cookies(res);
      expect(c.refresh_token.value).not.toBe(old);
      expect(c.refresh_token.attributes).toContain('path=/v1/auth');
      await http()
        .get('/v1/test-protected')
        .set('Cookie', `access_token=${c.access_token.value}`)
        .expect(200);
    });

    it('web mengabaikan refresh token di body; mobile tidak membaca cookie', async () => {
      const { refreshToken } = await verifiedUser('nina@example.com');
      await http().post('/v1/auth/refresh').send({ refreshToken }).expect(401);
      await mobile(http().post('/v1/auth/refresh'))
        .set('Cookie', `refresh_token=${refreshToken}`)
        .send({})
        .expect(401);
    });

    it('setiap refresh memberi refresh token baru berumur 7 hari, dalam family yang sama', async () => {
      const first = await verifiedUser('oki@example.com');
      const second = (await refreshMobile(first.refreshToken).expect(200)).body;
      const [a, b] = await Promise.all(
        [first.refreshToken, second.refreshToken].map((t) =>
          prisma.refreshToken.findUniqueOrThrow({ where: { tokenHash: hashToken(t) } }),
        ),
      );
      expect(b.familyId).toBe(a.familyId);
      expect(a.revokedAt).toBeInstanceOf(Date);
      expect(b.revokedAt).toBeNull();
      expect(b.expiresAt.getTime()).toBeGreaterThan(a.expiresAt.getTime());
    });

    it('refresh token lama dalam 10 detik tetap diterima (request bersamaan)', async () => {
      const { refreshToken } = await verifiedUser('putri@example.com');
      const [a, b] = await Promise.all([refreshMobile(refreshToken), refreshMobile(refreshToken)]);
      expect(a.status).toBe(200);
      expect(b.status).toBe(200);
      await refreshMobile(a.body.refreshToken).expect(200);
      await refreshMobile(b.body.refreshToken).expect(200);
    });

    it('refresh token lama sesudah 10 detik ditolak dan mencabut seluruh sesi itu', async () => {
      const { refreshToken } = await verifiedUser('rudi@example.com');
      const other = (await loginMobile('rudi@example.com').expect(200)).body;
      const next = (await refreshMobile(refreshToken).expect(200)).body;
      await markRotatedAgo(refreshToken, REFRESH_REUSE_GRACE_MS + 1_000);

      const res = await refreshMobile(refreshToken).expect(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
      // Token terbaru dari sesi yang sama ikut dicabut.
      await refreshMobile(next.refreshToken).expect(401);
      // Sesi dari login lain (perangkat lain) tidak terpengaruh.
      await refreshMobile(other.refreshToken).expect(200);
    });

    it('refresh token kedaluwarsa ditolak', async () => {
      const { refreshToken } = await verifiedUser('sari@example.com');
      await prisma.refreshToken.update({
        where: { tokenHash: hashToken(refreshToken) },
        data: { expiresAt: new Date(Date.now() - 1_000) },
      });
      await refreshMobile(refreshToken).expect(401);
    });

    it('token tidak dikenal atau tidak ada ditolak; cookie web yang gagal dihapus', async () => {
      await refreshMobile('a'.repeat(43)).expect(401);
      await mobile(http().post('/v1/auth/refresh')).send({}).expect(401);

      const res = await http()
        .post('/v1/auth/refresh')
        .set('Cookie', 'refresh_token=tidak-dikenal')
        .expect(401);
      const c = cookies(res);
      expect(c.refresh_token.value).toBe('');
      expect(c.refresh_token.attributes).toContain('expires=thu, 01 jan 1970');
      expect(c.access_token.value).toBe('');
    });

    it('menolak field yang tidak dikenal', async () => {
      const res = await mobile(http().post('/v1/auth/refresh'))
        .send({ refreshToken: 'x', extra: 1 })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /v1/auth/logout', () => {
    it('web: 204, cookie dihapus, refresh token dicabut', async () => {
      await verifiedUser('tari@example.com');
      const refreshToken = cookies(await login('tari@example.com').expect(200)).refresh_token.value;

      const res = await http()
        .post('/v1/auth/logout')
        .set('Cookie', `refresh_token=${refreshToken}`)
        .expect(204);
      const c = cookies(res);
      expect(c.access_token.value).toBe('');
      expect(c.refresh_token.value).toBe('');
      expect(c.refresh_token.attributes).toContain('path=/v1/auth');

      await http()
        .post('/v1/auth/refresh')
        .set('Cookie', `refresh_token=${refreshToken}`)
        .expect(401);
    });

    it('mobile: refresh token di body dicabut, juga token sebelumnya dalam masa toleransi', async () => {
      const { refreshToken } = await verifiedUser('umar@example.com');
      const next = (await refreshMobile(refreshToken).expect(200)).body;
      await logoutMobile(next.refreshToken).expect(204);
      await refreshMobile(next.refreshToken).expect(401);
      await refreshMobile(refreshToken).expect(401);
    });

    it('hanya mencabut sesi itu, bukan sesi perangkat lain', async () => {
      const a = await verifiedUser('vina@example.com');
      const b = (await loginMobile('vina@example.com').expect(200)).body;
      await logoutMobile(a.refreshToken).expect(204);
      await refreshMobile(b.refreshToken).expect(200);
    });

    it('tanpa token atau dengan token tidak dikenal tetap 204', async () => {
      await http().post('/v1/auth/logout').expect(204);
      await logoutMobile('tidak-dikenal').expect(204);
    });
  });

  describe('Lupa password', () => {
    it('forgot-password menjawab 204 sama untuk email terdaftar dan tidak', async () => {
      await verifiedUser('wati@example.com');
      const known = await http()
        .post('/v1/auth/forgot-password')
        .set('Accept-Language', 'en')
        .send({ email: 'WATI@example.com' })
        .expect(204);
      const unknown = await forgot('tidakada@example.com').expect(204);
      expect(known.body).toEqual(unknown.body);

      expect(mail.jobs.filter((j) => j.type === 'reset-password')).toEqual([
        { type: 'reset-password', to: 'wati@example.com', code: expect.stringMatching(/^\d{6}$/), lang: 'en' },
      ]);
    });

    it('kirim ulang kode reset lewat forgot-password, dengan jeda 60 detik', async () => {
      await verifiedUser('yani@example.com');
      await forgot('yani@example.com').expect(204);
      await forgot('yani@example.com').expect(204);
      expect(mail.countFor('yani@example.com', 'reset-password')).toBe(1);

      await skipCooldown('reset', 'yani@example.com');
      await forgot('yani@example.com').expect(204);
      expect(mail.countFor('yani@example.com', 'reset-password')).toBe(2);
    });

    it('kode verifikasi tidak bisa dipakai untuk reset, dan sebaliknya', async () => {
      await register('zaki@example.com').expect(201);
      const verifyCode = mail.lastCodeFor('zaki@example.com', 'verify-email');
      await forgot('zaki@example.com').expect(204);
      const resetCode = mail.lastCodeFor('zaki@example.com', 'reset-password');

      if (verifyCode !== resetCode) {
        const res = await verifyResetCode('zaki@example.com', verifyCode).expect(400);
        expect(res.body.code).toBe('INVALID_CODE');
        await http()
          .post('/v1/auth/verify-email')
          .send({ email: 'zaki@example.com', code: resetCode, password: PASSWORD })
          .expect(400);
      }
      // Hapus kode verifikasi, lalu pastikan kode reset tetap tidak bisa dipakai untuk verifikasi.
      await redis.del(VerificationCodeService.codeKey('verify', 'zaki@example.com'));
      await http()
        .post('/v1/auth/verify-email')
        .send({ email: 'zaki@example.com', code: resetCode, password: PASSWORD })
        .expect(400);
      await verifyResetCode('zaki@example.com', resetCode).expect(200);
    });

    it('kode reset salah ditolak; sesudah 5 kali salah kode hangus', async () => {
      await verifiedUser('agus@example.com');
      await forgot('agus@example.com').expect(204);
      const code = mail.lastCodeFor('agus@example.com', 'reset-password');
      for (let i = 0; i < CODE_MAX_ATTEMPTS; i++) {
        const res = await verifyResetCode('agus@example.com', wrongCode(code)).expect(400);
        expect(res.body.code).toBe('INVALID_CODE');
      }
      await verifyResetCode('agus@example.com', code).expect(400);
    });

    it('kode reset kedaluwarsa ditolak', async () => {
      await verifiedUser('bayu@example.com');
      await forgot('bayu@example.com').expect(204);
      const code = mail.lastCodeFor('bayu@example.com', 'reset-password');
      await redis.del(VerificationCodeService.codeKey('reset', 'bayu@example.com'));
      await verifyResetCode('bayu@example.com', code).expect(400);
    });

    it('kode benar memberi resetToken 10 menit, disimpan sebagai hash', async () => {
      await verifiedUser('cici@example.com');
      const resetToken = await getResetToken('cici@example.com');
      expect(resetToken).toMatch(/^[\w-]{43}$/);
      const key = ResetTokenService.key(resetToken);
      expect(key).not.toContain(resetToken);
      const ttl = await redis.ttl(key);
      expect(ttl).toBeGreaterThan(RESET_TOKEN_TTL_SECONDS - 5);
      expect(ttl).toBeLessThanOrEqual(RESET_TOKEN_TTL_SECONDS);
    });

    it('reset password mengganti password dan mencabut semua sesi', async () => {
      const a = await verifiedUser('dewi@example.com');
      const b = (await loginMobile('dewi@example.com').expect(200)).body;

      const resetToken = await getResetToken('dewi@example.com');
      const res = await resetPassword(resetToken).expect(204);
      expect(res.body).toEqual({});

      await login('dewi@example.com').expect(401);
      await login('dewi@example.com', NEW_PASSWORD).expect(200);
      await refreshMobile(a.refreshToken).expect(401);
      await refreshMobile(b.refreshToken).expect(401);
    });

    it('akun belum terverifikasi menjadi terverifikasi setelah reset password', async () => {
      await register('edo@example.com').expect(201);
      const resetToken = await getResetToken('edo@example.com');
      await resetPassword(resetToken).expect(204);

      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'edo@example.com' } });
      expect(user.emailVerifiedAt).toBeInstanceOf(Date);
      await login('edo@example.com', NEW_PASSWORD).expect(200);
    });

    it('password tidak bisa diganti dengan resetToken yang sudah dipakai atau tidak dikenal', async () => {
      await verifiedUser('fani@example.com');
      const resetToken = await getResetToken('fani@example.com');
      await resetPassword(resetToken).expect(204);

      const reused = await resetPassword(resetToken, 'passwordLain!1').expect(400);
      expect(reused.body).toEqual({
        statusCode: 400,
        code: 'INVALID_CODE',
        message: 'Invalid or expired code',
        error: 'Bad Request',
      });
      await resetPassword('a'.repeat(43)).expect(400);
      await login('fani@example.com', NEW_PASSWORD).expect(200);
    });

    it('password tidak bisa diganti tanpa resetToken', async () => {
      const res = await http()
        .post('/v1/auth/reset-password')
        .send({ newPassword: NEW_PASSWORD })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['kurang dari 8 karakter', 'a'.repeat(7)],
      ['lebih dari 72 karakter', 'a'.repeat(73)],
      ['berisi emoji', 'rahasia123😀'],
      ['berisi huruf non-latin', 'пароль123'],
    ])('password baru %s ditolak, resetToken tetap berlaku', async (_, newPassword) => {
      await verifiedUser('gilang@example.com');
      const resetToken = await getResetToken('gilang@example.com');
      const res = await resetPassword(resetToken, newPassword).expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.message).toEqual(
        expect.arrayContaining([expect.stringContaining('newPassword')]),
      );
      await resetPassword(resetToken).expect(204);
    });

    it('resetToken kedaluwarsa ditolak', async () => {
      await verifiedUser('hana@example.com');
      const resetToken = await getResetToken('hana@example.com');
      await redis.del(ResetTokenService.key(resetToken));
      await resetPassword(resetToken).expect(400);
    });
  });
});
