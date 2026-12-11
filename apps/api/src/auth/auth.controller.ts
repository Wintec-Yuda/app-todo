import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { langFromHeader } from '../common/language.js';
import { AuthService, type PublicUser } from './auth.service.js';
import { RegisterDto, ResendCodeDto, VerifyEmailDto } from './dto/auth.dto.js';

/** Batas endpoint auth: 5 request per menit (docs/keamanan.md). */
export const AUTH_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
  verifyEmail(@Body() dto: VerifyEmailDto): Promise<{ user: PublicUser }> {
    return this.auth.verifyEmail(dto.email, dto.code, dto.password);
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
}
