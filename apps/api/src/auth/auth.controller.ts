import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { langFromHeader } from '../common/language.js';
import type { Env } from '../config/env.js';
import { AuthService, type PublicUser, type Session } from './auth.service.js';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResendCodeDto,
  ResetPasswordDto,
  VerifyEmailDto,
  VerifyResetCodeDto,
} from './dto/auth.dto.js';
import {
  clearSessionCookies,
  isMobile,
  readRefreshToken,
  setSessionCookies,
} from './session-transport.js';
import { type TokenPair, unauthorized } from './token.service.js';

/** Batas endpoint auth: 5 request per menit (docs/keamanan.md). */
export const AUTH_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

/** Jawaban login dan verifikasi email: web mendapat cookie, mobile mendapat token di body. */
type SessionBody = { user: PublicUser } | ({ user: PublicUser } & TokenPair);

@Controller('auth')
export class AuthController {
  private readonly secureCookies: boolean;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    this.secureCookies = new URL(config.get('WEB_ORIGIN', { infer: true })).protocol === 'https:';
  }

  @Post('register')
  @Throttle(AUTH_THROTTLE)
  register(
    @Body() dto: RegisterDto,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<PublicUser> {
    return this.auth.register(dto.email, dto.password, langFromHeader(acceptLanguage));
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Throttle(AUTH_THROTTLE)
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionBody> {
    const session = await this.auth.verifyEmail(dto.email, dto.code, dto.password);
    return this.sendSession(req, res, session);
  }

  @Post('resend-code')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(AUTH_THROTTLE)
  async resendCode(
    @Body() dto: ResendCodeDto,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<void> {
    await this.auth.resendCode(dto.email, langFromHeader(acceptLanguage));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle(AUTH_THROTTLE)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<SessionBody> {
    const session = await this.auth.login(dto.email, dto.password, langFromHeader(acceptLanguage));
    return this.sendSession(req, res, session);
  }

  /** Mobile: { accessToken, refreshToken }. Web: cookie baru dan body kosong ({}). */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TokenPair | Record<string, never>> {
    const mobile = isMobile(req);
    const refreshToken = readRefreshToken(req, dto.refreshToken);
    try {
      if (!refreshToken) throw unauthorized();
      const tokens = await this.auth.refresh(refreshToken);
      if (mobile) return tokens;
      setSessionCookies(res, tokens, this.secureCookies);
      return {};
    } catch (error) {
      // Cookie yang sudah tidak berlaku dihapus, supaya browser tidak terus mengirimnya.
      if (!mobile) clearSessionCookies(res, this.secureCookies);
      throw error;
    }
  }

  /** Selalu 204, juga tanpa token atau dengan token yang sudah tidak berlaku. */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(readRefreshToken(req, dto.refreshToken));
    if (!isMobile(req)) clearSessionCookies(res, this.secureCookies);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(AUTH_THROTTLE)
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<void> {
    await this.auth.forgotPassword(dto.email, langFromHeader(acceptLanguage));
  }

  @Post('verify-reset-code')
  @HttpCode(HttpStatus.OK)
  @Throttle(AUTH_THROTTLE)
  verifyResetCode(@Body() dto: VerifyResetCodeDto): Promise<{ resetToken: string }> {
    return this.auth.verifyResetCode(dto.email, dto.code);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(AUTH_THROTTLE)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    await this.auth.resetPassword(dto.resetToken, dto.newPassword);
  }

  private sendSession(req: Request, res: Response, session: Session): SessionBody {
    if (isMobile(req)) return { ...session.tokens, user: session.user };
    setSessionCookies(res, session.tokens, this.secureCookies);
    return { user: session.user };
  }
}
