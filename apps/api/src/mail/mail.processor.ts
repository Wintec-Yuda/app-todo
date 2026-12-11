import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { REDIS } from '../redis/redis.module.js';
import { MailSender } from './mail-sender.service.js';
import { MAIL_QUEUE, type MailJob } from './mail.types.js';

/** Mengambil pekerjaan dari antrean email lalu mengirimnya. Hanya jalan di proses worker. */
@Injectable()
export class MailProcessor implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(MailProcessor.name);
  private worker?: Worker<MailJob>;

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    private readonly sender: MailSender,
  ) {}

  onApplicationBootstrap(): void {
    this.worker = new Worker<MailJob>(MAIL_QUEUE, (job) => this.sender.send(job.data), {
      connection: this.redis,
      concurrency: 5,
    });
    // Log tanpa data pekerjaan, karena berisi kode dan alamat email.
    this.worker.on('completed', (job) => this.logger.log(`Email ${job.name} #${job.id} terkirim`));
    this.worker.on('failed', (job, err) =>
      this.logger.warn(
        `Email ${job?.name} #${job?.id} gagal (percobaan ${job?.attemptsMade}): ${err.message}`,
      ),
    );
    this.worker.on('error', (err) => this.logger.error(`Worker error: ${err.message}`));
    this.logger.log(`Worker mendengarkan antrean "${MAIL_QUEUE}"`);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
  }
}
