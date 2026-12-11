import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Redis } from 'ioredis';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MailQueue } from '../src/mail/mail-queue.service.js';
import type { MailJob } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { REDIS } from '../src/redis/redis.module.js';
import { TEST_REDIS_DB } from './test-env.js';

export interface TestAppOptions {
  /** false: batas request dimatikan, untuk test yang mengirim banyak request ke endpoint auth. */
  throttle?: boolean;
  /** Ganti antrean email, misalnya dengan FakeMailQueue. Kalau kosong, antrean BullMQ asli dipakai. */
  mailQueue?: Pick<MailQueue, 'enqueue'>;
}

/** Membuat app persis seperti main.ts, untuk test e2e. */
export async function createTestApp(options: TestAppOptions = {}): Promise<NestExpressApplication> {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (options.throttle === false) {
    builder = builder.overrideProvider(ThrottlerGuard).useValue({ canActivate: () => true });
  }
  if (options.mailQueue) {
    builder = builder.overrideProvider(MailQueue).useValue(options.mailQueue);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
  configureApp(app);
  await app.init();
  return app;
}

/** Menampung email yang seharusnya masuk antrean, supaya test bisa membaca kodenya. */
export class FakeMailQueue implements Pick<MailQueue, 'enqueue'> {
  readonly jobs: MailJob[] = [];

  async enqueue(job: MailJob): Promise<void> {
    this.jobs.push(job);
  }

  lastCodeFor(email: string): string {
    const job = this.jobs.findLast((j) => j.to === email);
    if (!job) throw new Error(`Tidak ada email untuk ${email}`);
    return job.code;
  }

  countFor(email: string): number {
    return this.jobs.filter((j) => j.to === email).length;
  }
}

/** Mengosongkan data test: semua user (tugas dan refresh token ikut terhapus) dan Redis test. */
export async function resetData(app: NestExpressApplication): Promise<void> {
  await app.get(PrismaService).user.deleteMany();
  const redis = app.get<Redis>(REDIS);
  // Pengaman: jangan pernah mengosongkan Redis development.
  if (redis.options.db !== TEST_REDIS_DB) throw new Error('Redis test harus memakai database 1');
  await redis.flushdb();
}
