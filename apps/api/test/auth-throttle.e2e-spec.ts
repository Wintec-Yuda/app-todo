import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AUTH_THROTTLE } from '../src/auth/auth.controller.js';
import { createTestApp, FakeMailQueue, resetData } from './app.js';

/** Request keenam dalam satu menit ditolak (docs/keamanan.md). Setiap endpoint dihitung sendiri. */
describe('Batas request endpoint auth', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ mailQueue: new FakeMailQueue() });
    await resetData(app);
  });

  afterAll(async () => {
    await resetData(app);
    await app.close();
  });

  it.each([
    ['register', '/v1/auth/register', { email: 'batas@example.com', password: 'rahasia123' }],
    ['verifikasi kode', '/v1/auth/verify-email', { email: 'batas@example.com', code: '123456', password: 'rahasia123' }],
    ['kirim ulang kode', '/v1/auth/resend-code', { email: 'batas@example.com' }],
    ['login', '/v1/auth/login', { email: 'batas@example.com', password: 'rahasia123' }],
    ['lupa password', '/v1/auth/forgot-password', { email: 'batas@example.com' }],
    ['verifikasi kode reset', '/v1/auth/verify-reset-code', { email: 'batas@example.com', code: '123456' }],
    ['reset password', '/v1/auth/reset-password', { resetToken: 'x', newPassword: 'rahasia123' }],
  ])('%s: 5 kali per menit', async (_, path, body) => {
    const server = app.getHttpServer();
    for (let i = 0; i < AUTH_THROTTLE.default.limit; i++) {
      const res = await request(server).post(path).send(body);
      expect(res.status).not.toBe(429);
    }
    const res = await request(server).post(path).send(body).expect(429);
    expect(res.body).toEqual({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests',
      error: 'Too Many Requests',
    });
  });
});
