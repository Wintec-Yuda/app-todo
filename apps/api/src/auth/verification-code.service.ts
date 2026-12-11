import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt } from 'node:crypto';
import type { Redis } from 'ioredis';
import type { Env } from '../config/env.js';
import { REDIS } from '../redis/redis.module.js';

/** Kode verifikasi email dan kode reset password disimpan terpisah (docs/auth.md). */
export type CodePurpose = 'verify' | 'reset';

export const CODE_TTL_SECONDS = 10 * 60;
export const CODE_RESEND_SECONDS = 60;
export const CODE_MAX_ATTEMPTS = 5;

/**
 * Cek kode secara atomik:
 * - kode tidak ada (belum dibuat, kedaluwarsa, atau sudah dipakai) -> 0
 * - kode benar -> hapus (sekali pakai) dan 1
 * - kode salah -> tambah hitungan salah; pada salah ke-5 kode dihapus -> 0
 */
const CHECK_SCRIPT = `
local stored = redis.call('HGET', KEYS[1], 'hash')
if not stored then return 0 end
if stored == ARGV[1] then
  redis.call('DEL', KEYS[1])
  return 1
end
local attempts = redis.call('HINCRBY', KEYS[1], 'attempts', 1)
if attempts >= tonumber(ARGV[2]) then redis.call('DEL', KEYS[1]) end
return 0
`;

@Injectable()
export class VerificationCodeService {
  private readonly secret: string;

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    config: ConfigService<Env, true>,
  ) {
    // Kunci turunan, supaya JWT_SECRET tidak dipakai langsung untuk dua keperluan.
    this.secret = createHmac('sha256', config.get('JWT_SECRET', { infer: true }))
      .update('verification-code')
      .digest('hex');
  }

  /** Kunci Redis; dipakai juga oleh test. */
  static codeKey(purpose: CodePurpose, email: string): string {
    return `code:${purpose}:${email}`;
  }

  static cooldownKey(purpose: CodePurpose, email: string): string {
    return `code:${purpose}:cooldown:${email}`;
  }

  /**
   * Membuat kode baru dan mengganti kode lama, kecuali kode terakhir dibuat kurang dari 60 detik lalu.
   * Mengembalikan kode (untuk dikirim lewat email) atau null kalau masih dalam jeda.
   */
  async issue(purpose: CodePurpose, email: string): Promise<string | null> {
    const allowed = await this.redis.set(
      VerificationCodeService.cooldownKey(purpose, email),
      '1',
      'EX',
      CODE_RESEND_SECONDS,
      'NX',
    );
    if (allowed !== 'OK') return null;

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const key = VerificationCodeService.codeKey(purpose, email);
    await this.redis
      .multi()
      .del(key)
      .hset(key, { hash: this.hash(purpose, email, code), attempts: 0 })
      .expire(key, CODE_TTL_SECONDS)
      .exec();
    return code;
  }

  /** true kalau kode benar; kode yang benar langsung hangus. */
  async consume(purpose: CodePurpose, email: string, code: string): Promise<boolean> {
    const result = await this.redis.eval(
      CHECK_SCRIPT,
      1,
      VerificationCodeService.codeKey(purpose, email),
      this.hash(purpose, email, code),
      CODE_MAX_ATTEMPTS,
    );
    return result === 1;
  }

  /**
   * Hanya hash yang disimpan. HMAC dengan secret server, supaya isi Redis saja tidak cukup
   * untuk menebak kode 6 angka; tujuan dan email ikut di-hash, jadi kode verifikasi tidak
   * berlaku sebagai kode reset dan sebaliknya.
   */
  private hash(purpose: CodePurpose, email: string, code: string): string {
    return createHmac('sha256', this.secret).update(`${purpose}:${email}:${code}`).digest('hex');
  }
}
