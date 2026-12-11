import { Global, Inject, Injectable, Module, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import type { Env } from '../config/env.js';

/** Token untuk koneksi Redis bersama (kode verifikasi dan antrean email). */
export const REDIS = Symbol('REDIS');

export function createRedis(url: string): Redis {
  // maxRetriesPerRequest: null diwajibkan BullMQ.
  return new Redis(url, { maxRetriesPerRequest: null });
}

@Injectable()
class RedisCloser implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    if (this.redis.status !== 'end') await this.redis.quit();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createRedis(config.get('REDIS_URL', { infer: true })),
    },
    RedisCloser,
  ],
  exports: [REDIS],
})
export class RedisModule {}
