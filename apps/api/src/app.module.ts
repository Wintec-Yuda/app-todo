import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

/** Batas umum: 100 request per menit. Endpoint auth memakai batas lebih ketat (5 per menit) lewat @Throttle. */
export const DEFAULT_THROTTLE = { ttl: 60_000, limit: 100 };

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Saat ngoding .env ada di folder utama repo; di Docker dan CI nilainya dari environment.
      envFilePath: ['../../.env'],
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([DEFAULT_THROTTLE]),
    PrismaModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
