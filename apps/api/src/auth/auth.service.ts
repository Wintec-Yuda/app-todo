import { HttpStatus, Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { ApiException } from '../common/api-exception.js';
import type { Lang } from '../common/language.js';
import { Prisma } from '../generated/prisma/client.js';
import { MailQueue } from '../mail/mail-queue.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { VerificationCodeService } from './verification-code.service.js';

export const BCRYPT_ROUNDS = 12;

export interface PublicUser {
  id: string;
  email: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: VerificationCodeService,
    private readonly mail: MailQueue,
  ) {}

  /**
   * Membuat akun belum terverifikasi, atau mengganti password akun yang belum terverifikasi.
   * Kode verifikasi dikirim lewat antrean; kalau kode terakhir dibuat kurang dari 60 detik lalu,
   * kode itu tetap berlaku dan tidak ada email baru.
   */
  async register(email: string, password: string, lang: Lang): Promise<PublicUser> {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await this.saveUnverified(email, passwordHash);
    await this.sendVerificationCode(user.email, lang);
    return { id: user.id, email: user.email };
  }

  /**
   * Menandai email terverifikasi. Password harus sama dengan saat register terakhir.
   * Token diberikan mulai sesi 3; sekarang jawabannya data user saja.
   */
  async verifyEmail(email: string, code: string, password: string): Promise<{ user: PublicUser }> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt || !user.passwordHash) {
      throw invalidCode();
    }
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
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
    return { user: { id: user.id, email: user.email } };
  }

  /** Selalu berhasil dari sisi client, supaya tidak membocorkan email yang terdaftar. */
  async resendCode(email: string, lang: Lang): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt || !user.passwordHash) return;
    await this.sendVerificationCode(email, lang);
  }

  private async sendVerificationCode(email: string, lang: Lang): Promise<void> {
    const code = await this.codes.issue('verify', email);
    if (code) await this.mail.enqueue({ type: 'verify-email', to: email, code, lang });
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

function emailTaken(): ApiException {
  return new ApiException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'Email already registered');
}
