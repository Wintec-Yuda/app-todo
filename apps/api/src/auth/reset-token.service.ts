import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Redis } from 'ioredis';
import { REDIS } from '../redis/redis.module.js';
import { hashToken } from './token.service.js';

/** resetToken berlaku 10 menit dan sekali pakai (docs/auth.md). */
export const RESET_TOKEN_TTL_SECONDS = 10 * 60;

/**
 * resetToken diberikan setelah kode reset benar, dan ditukar dengan password baru.
 * Di Redis hanya hash-nya, berisi id user.
 */
@Injectable()
export class ResetTokenService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  static key(rawToken: string): string {
    return `reset-token:${hashToken(rawToken)}`;
  }

  async issue(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.redis.set(ResetTokenService.key(token), userId, 'EX', RESET_TOKEN_TTL_SECONDS);
    return token;
  }

  /** Id user pemilik token, atau null. Token langsung hangus (GETDEL), jadi hanya bisa dipakai sekali. */
  async consume(rawToken: string): Promise<string | null> {
    return this.redis.getdel(ResetTokenService.key(rawToken));
  }
}
