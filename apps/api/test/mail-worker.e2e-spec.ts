import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { MailQueue } from '../src/mail/mail-queue.service.js';
import { WorkerModule } from '../src/worker.module.js';
import { createTestApp, resetData } from './app.js';

interface MailpitSummary {
  ID: string;
  Subject: string;
}

const mailpit = process.env.MAILPIT_URL!;

/** Menunggu email untuk alamat ini masuk ke Mailpit. */
async function waitForMail(to: string, timeoutMs = 15_000): Promise<{ subject: string; text: string }> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const search = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await search.json()) as { messages: MailpitSummary[] };
    if (messages.length > 0) {
      const message = await fetch(`${mailpit}/api/v1/message/${messages[0].ID}`);
      const body = (await message.json()) as { Subject: string; Text: string };
      return { subject: body.Subject, text: body.Text };
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Email untuk ${to} tidak masuk ke Mailpit`);
}

/** Alur lengkap: API -> antrean BullMQ di Redis -> worker -> SMTP Mailpit -> kode dipakai verifikasi. */
describe('Worker email', () => {
  let app: NestExpressApplication;
  let worker: INestApplicationContext;

  beforeAll(async () => {
    app = await createTestApp({ throttle: false });
    worker = await NestFactory.createApplicationContext(WorkerModule, { logger: false });
    await resetData(app);
  });

  afterAll(async () => {
    await resetData(app);
    await worker.close();
    await app.close();
  });

  it('mengirim kode verifikasi ke Mailpit, dan kode itu memverifikasi akun', async () => {
    const email = `worker-${Date.now()}@example.com`;
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({ email, password: 'rahasia123' })
      .expect(201);

    const mail = await waitForMail(email);
    expect(mail.subject).toBe('Kode verifikasi App Todo');
    const code = /\b(\d{6})\b/.exec(mail.text)?.[1];
    expect(code).toMatch(/^\d{6}$/);

    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ email, code, password: 'rahasia123' })
      .expect(200);
  });

  it('memakai bahasa dari Accept-Language', async () => {
    const email = `worker-en-${Date.now()}@example.com`;
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .set('Accept-Language', 'en')
      .send({ email, password: 'rahasia123' })
      .expect(201);

    const mail = await waitForMail(email);
    expect(mail.subject).toBe('Your App Todo verification code');
  });

  it('pekerjaan yang selesai dihapus dari antrean, jadi kode tidak tertinggal di Redis', async () => {
    const queue = app.get(MailQueue).rawQueue;
    // Penghapusan terjadi sesaat setelah email terkirim; beri waktu sebentar.
    await vi.waitFor(
      async () =>
        expect(await queue.getJobCounts()).toMatchObject({
          waiting: 0,
          active: 0,
          completed: 0,
          failed: 0,
          delayed: 0,
        }),
      { timeout: 5_000 },
    );
  });
});
