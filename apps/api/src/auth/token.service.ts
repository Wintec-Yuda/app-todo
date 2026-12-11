import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { ApiException } from '../common/api-exception.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Umur token (docs/auth.md). */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Refresh token yang baru saja diganti masih diterima selama ini, untuk request bersamaan. */
export const REFRESH_REUSE_GRACE_MS = 10_000;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AccessTokenPayload {
  sub: string;
}

export interface VerifiedAccessToken extends AccessTokenPayload {
  exp: number;
}

/**
 * Access token: JWT HS256 berumur 15 menit, isinya hanya id user.
 * Refresh token: teks acak 256 bit; di database hanya hash SHA-256-nya.
 * Semua refresh token dari satu login punya family_id yang sama; setiap refresh mengganti token
 * (rotasi), dan token lama yang dipakai lagi setelah masa toleransi mencabut seluruh family.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /** Sesi baru (login, verifikasi email): family baru. */
  async createSession(userId: string): Promise<TokenPair> {
    return this.issue(userId, crypto.randomUUID());
  }

  /** Token sah: id user dan waktu habisnya (detik sejak epoch, dipakai realtime untuk memutus koneksi). */
  async verifyAccessToken(token: string): Promise<VerifiedAccessToken | null> {
    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload & { exp?: unknown }>(token, {
        algorithms: ['HS256'],
      });
      return typeof payload.sub === 'string' && typeof payload.exp === 'number'
        ? { sub: payload.sub, exp: payload.exp }
        : null;
    } catch {
      return null;
    }
  }

  /** Menukar refresh token dengan pasangan token baru. Token yang ditukar langsung dicabut. */
  async refresh(rawToken: string): Promise<{ userId: string; tokens: TokenPair }> {
    const now = new Date();
    let token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
    });
    if (!token || token.expiresAt <= now) throw unauthorized();

    if (!token.revokedAt) {
      // Syarat revokedAt: null membuat hanya satu dari request bersamaan yang menang.
      const { count } = await this.prisma.refreshToken.updateMany({
        where: { id: token.id, revokedAt: null },
        data: { revokedAt: now },
      });
      if (count === 1) {
        return { userId: token.userId, tokens: await this.issue(token.userId, token.familyId) };
      }
      token = await this.prisma.refreshToken.findUnique({ where: { id: token.id } });
      if (!token?.revokedAt) throw unauthorized();
    }

    // Token sudah pernah ditukar. Dalam 10 detik dan sesinya masih aktif: request bersamaan.
    const withinGrace = now.getTime() - token.revokedAt.getTime() <= REFRESH_REUSE_GRACE_MS;
    if (withinGrace && (await this.isFamilyActive(token.familyId, now))) {
      return { userId: token.userId, tokens: await this.issue(token.userId, token.familyId) };
    }

    // Selain itu dianggap token curian: seluruh sesi dicabut.
    await this.revokeFamily(token.familyId);
    throw unauthorized();
  }

  /** Logout: mencabut sesi milik refresh token ini. Token yang tidak dikenal diabaikan. */
  async revoke(rawToken: string): Promise<void> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      select: { familyId: true },
    });
    if (token) await this.revokeFamily(token.familyId);
  }

  /** Mencabut semua sesi user, misalnya setelah reset password. */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issue(userId: string, familyId: string): Promise<TokenPair> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId } satisfies AccessTokenPayload,
      { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_TTL_SECONDS },
    );
    return { accessToken, refreshToken };
  }

  private async isFamilyActive(familyId: string, now: Date): Promise<boolean> {
    const active = await this.prisma.refreshToken.count({
      where: { familyId, revokedAt: null, expiresAt: { gt: now } },
    });
    return active > 0;
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

/** Refresh token sudah acak 256 bit, jadi SHA-256 tanpa salt cukup dan bisa dicari langsung. */
export function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export function unauthorized(): ApiException {
  return new ApiException(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', 'Unauthorized');
}
