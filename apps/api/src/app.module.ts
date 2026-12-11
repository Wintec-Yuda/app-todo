import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { AppConfigModule } from './config/config.module.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { TasksModule } from './tasks/tasks.module.js';

/** Batas umum: 100 request per menit. Endpoint auth memakai batas lebih ketat (5 per menit) lewat @Throttle. */
export const DEFAULT_THROTTLE = { ttl: 60_000, limit: 100 };

@Module({
  imports: [
    AppConfigModule,
    ThrottlerModule.forRoot([DEFAULT_THROTTLE]),
    PrismaModule,
    RedisModule,
    HealthModule,
    AuthModule,
    TasksModule,
  ],
  providers: [
    // useExisting supaya test bisa mengganti ThrottlerGuard lewat overrideProvider.
    ThrottlerGuard,
    { provide: APP_GUARD, useExisting: ThrottlerGuard },
  ],
})
export class AppModule {}
