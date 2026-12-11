import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { Env } from '../config/env.js';
import { MailQueue } from '../mail/mail-queue.service.js';
import { AccessTokenGuard } from './access-token.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { ResetTokenService } from './reset-token.service.js';
import { TokenService } from './token.service.js';
import { VerificationCodeService } from './verification-code.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    VerificationCodeService,
    TokenService,
    ResetTokenService,
    AccessTokenGuard,
    MailQueue,
  ],
  // Modul lain (tugas di sesi 4) memakai AccessTokenGuard untuk endpoint yang perlu token.
  exports: [TokenService, AccessTokenGuard],
})
export class AuthModule {}
