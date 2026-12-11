import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../config/env.js';
import { renderMail } from './mail.templates.js';
import type { MailJob } from './mail.types.js';

/** Dipakai worker: mengirim email lewat SMTP (lokal: Mailpit). */
@Injectable()
export class MailSender implements OnApplicationShutdown {
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    const user = config.get('SMTP_USER', { infer: true });
    const pass = config.get('SMTP_PASSWORD', { infer: true });
    this.transport = nodemailer.createTransport({
      host: config.get('SMTP_HOST', { infer: true }),
      port: config.get('SMTP_PORT', { infer: true }),
      auth: user ? { user, pass } : undefined,
    });
    this.from = config.get('MAIL_FROM', { infer: true });
  }

  async send(job: MailJob): Promise<void> {
    const content = renderMail(job);
    await this.transport.sendMail({ from: this.from, to: job.to, ...content });
  }

  onApplicationShutdown(): void {
    this.transport.close();
  }
}
