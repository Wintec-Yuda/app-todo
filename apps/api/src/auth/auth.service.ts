import { HttpStatus, Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { ApiException } from '../common/api-exception.js';
import type { Lang } from '../common/language.js';
import { Prisma } from '../generated/prisma/client.js';
import { MailQueue } from '../mail/mail-queue.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResetTokenService } from './reset-token.service.js';
import { TokenService, type TokenPair } from './token.service.js';
import { type CodePurpose, VerificationCodeService } from './verification-code.service.js';

export const BCRYPT_ROUNDS = 12;

export interface PublicUser {
  id: string;
  email: string;
}

/** Hasil login dan verifikasi email; controller menentukan token dikirim lewat cookie atau body. */
export interface Session {
  user: PublicUser;
  tokens: TokenPair;
}

/**
 * Hash pengganti untuk email yang tidak terdaftar, supaya waktu jawab login sama dengan
 * password salah dan tidak membocorkan email yang terdaftar.
 */
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: VerificationCodeService,
    private readonly mail: MailQueue,
    private readonly tokens: TokenService,
    private readonly resetTokens: ResetTokenService,
  ) {}

  /**
   * Membuat akun belum terverifikasi, atau mengganti password akun yang belum terverifikasi.
   * Kode verifikasi dikirim lewat antrean; kalau kode terakhir dibuat kurang dari 60 detik lalu,
   * kode itu tetap berlaku dan tidak ada email baru.
   */
  async register(email: string, password: string, lang: Lang): Promise<PublicUser> {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await this.saveUnverified(email, passwordHash);
    await this.sendCode('verify', user.email, lang);
    return { id: user.id, email: user.email };
  }

  /** Menandai email terverifikasi dan langsung membuat sesi. Password harus sama dengan saat register terakhir. */
  async verifyEmail(email: string, code: string, password: string): Promise<Session> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt || !user.passwordHash) {
      throw invalidCode();
    }
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw invalidCredentials();
    }
    if (!(await this.codes.consume('verify', email, code))) {
      throw invalidCode();
    }
    // Syarat emailVerifiedAt: null mencegah dua request bersamaan sama-sama dianggap berhasil.
    const { count } = await this.prisma.user.updateMany({
      where: { id: user.id, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    if (count === 0) throw invalidCode();
    return this.startSession({ id: user.id, email: user.email });
  }

  /**
   * Login dengan email dan password. Akun belum terverifikasi dengan password benar mendapat
   * kode baru (tetap dengan jeda 60 detik) dan jawaban EMAIL_NOT_VERIFIED.
   */
  async login(email: string, password: string, lang: Lang): Promise<Session> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user?.passwordHash || !matches) throw invalidCredentials();

    if (!user.emailVerifiedAt) {
      await this.sendCode('verify', user.email, lang);
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        'EMAIL_NOT_VERIFIED',
        'Email has not been verified',
      );
    }
    return this.startSession({ id: user.id, email: user.email });
  }

  /** Pasangan token baru untuk refresh token yang masih berlaku. */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const { tokens } = await this.tokens.refresh(refreshToken);
    return tokens;
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.tokens.revoke(refreshToken);
  }

  /** Selalu berhasil dari sisi client, terdaftar atau tidak. Kode dikirim dengan jeda 60 detik. */
  async forgotPassword(email: string, lang: Lang): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (user) await this.sendCode('reset', email, lang);
  }

  /** Kode reset benar -> resetToken (10 menit, sekali pakai). */
  async verifyResetCode(email: string, code: string): Promise<{ resetToken: string }> {
    if (!(await this.codes.consume('reset', email, code))) throw invalidCode();
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) throw invalidCode();
    return { resetToken: await this.resetTokens.issue(user.id) };
  }

  /** Mengganti password, menandai email terverifikasi, dan mencabut semua sesi. User lalu login. */
  async resetPassword(resetToken: string, newPassword: string): Promise<void> {
    const userId = await this.resetTokens.consume(resetToken);
    if (!userId) throw invalidCode();
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw invalidCode();
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
    });
    await this.tokens.revokeAllForUser(userId);
  }

  private async startSession(user: PublicUser): Promise<Session> {
    return { user, tokens: await this.tokens.createSession(user.id) };
  }

  /** Selalu berhasil dari sisi client, supaya tidak membocorkan email yang terdaftar. */
  async resendCode(email: string, lang: Lang): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt || !user.passwordHash) return;
    await this.sendCode('verify', email, lang);
  }

  private async sendCode(purpose: CodePurpose, email: string, lang: Lang): Promise<void> {
    const code = await this.codes.issue(purpose, email);
    if (!code) return;
    const type = purpose === 'verify' ? 'verify-email' : 'reset-password';
    await this.mail.enqueue({ type, to: email, code, lang });
  }

  private async saveUnverified(
    email: string,
    passwordHash: string,
    retry = true,
  ): Promise<PublicUser> {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      const { count } = await this.prisma.user.updateMany({
        where: { id: existing.id, emailVerifiedAt: null },
        data: { passwordHash },
      });
      if (count === 0) throw emailTaken();
      return { id: existing.id, email: existing.email };
    }
    try {
      return await this.prisma.user.create({
        data: { email, passwordHash },
        select: { id: true, email: true },
      });
    } catch (error) {
      // Register bersamaan dengan email yang sama: ulangi sekali sebagai akun yang sudah ada.
      if (retry && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.saveUnverified(email, passwordHash, false);
      }
      throw error;
    }
  }
}

function invalidCode(): ApiException {
  return new ApiException(HttpStatus.BAD_REQUEST, 'INVALID_CODE', 'Invalid or expired code');
}

function invalidCredentials(): ApiException {
  return new ApiException(HttpStatus.UNAUTHORIZED, 'INVALID_CREDENTIALS', 'Invalid email or password');
}

function emailTaken(): ApiException {
  return new ApiException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'Email already registered');
}
