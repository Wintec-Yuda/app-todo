import { Module } from '@nestjs/common';
import { MailQueue } from '../mail/mail-queue.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { VerificationCodeService } from './verification-code.service.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, VerificationCodeService, MailQueue],
})
export class AuthModule {}
