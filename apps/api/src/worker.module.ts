import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module.js';
import { MailProcessor } from './mail/mail.processor.js';
import { MailSender } from './mail/mail-sender.service.js';
import { RedisModule } from './redis/redis.module.js';

/** Proses worker: kode NestJS yang sama dengan API, tanpa HTTP. */
@Module({
  imports: [AppConfigModule, RedisModule],
  providers: [MailSender, MailProcessor],
})
export class WorkerModule {}
