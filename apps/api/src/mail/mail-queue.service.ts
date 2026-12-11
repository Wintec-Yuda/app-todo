import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { REDIS } from '../redis/redis.module.js';
import { MAIL_JOB_ATTEMPTS, MAIL_JOB_BACKOFF_MS, MAIL_QUEUE, type MailJob } from './mail.types.js';

/** Dipakai API: memasukkan email ke antrean tanpa menunggu email terkirim. */
@Injectable()
export class MailQueue implements OnApplicationShutdown {
  private readonly queue: Queue<MailJob>;

  constructor(@Inject(REDIS) redis: Redis) {
    this.queue = new Queue<MailJob>(MAIL_QUEUE, { connection: redis });
  }

  async enqueue(job: MailJob): Promise<void> {
    await this.queue.add(job.type, job, {
      attempts: MAIL_JOB_ATTEMPTS,
      backoff: { type: 'exponential', delay: MAIL_JOB_BACKOFF_MS },
      // Data pekerjaan berisi kode, jadi langsung dihapus setelah selesai atau gagal total.
      removeOnComplete: true,
      removeOnFail: true,
    });
  }

  /** Untuk test. */
  get rawQueue(): Queue<MailJob> {
    return this.queue;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
  }
}
