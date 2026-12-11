import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DEFAULT_THROTTLE } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './app.js';

describe('GET /health', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('menjawab 200 dan database ok', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('tidak memakai prefix /v1', async () => {
    await request(app.getHttpServer()).get('/v1/health').expect(404);
  });

  it('memakai database todo_test', async () => {
    const prisma = app.get(PrismaService);
    const rows = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
    expect(rows[0].db).toBe('todo_test');
  });

  it('tabel sesuai ERD sudah dibuat oleh migrasi', async () => {
    const prisma = app.get(PrismaService);
    const rows = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'
      ORDER BY table_name`;
    expect(rows.map((r) => r.table_name)).toEqual(['refresh_tokens', 'tasks', 'users']);
  });
});

describe('Keamanan dasar', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('memasang header helmet dan menyembunyikan x-powered-by', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('CORS hanya untuk alamat web, dengan credentials', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'http://localhost:3001');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3001');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const other = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'http://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('menolak body JSON di atas 100 KB', async () => {
    const big = { data: 'x'.repeat(101 * 1024) };
    await request(app.getHttpServer()).post('/v1/anything').send(big).expect(413);
  });

});

describe('Batas request', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('membatasi 100 request per menit', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < DEFAULT_THROTTLE.limit; i++) {
      await request(server).get('/health').expect(200);
    }
    await request(server).get('/health').expect(429);
  });
});
