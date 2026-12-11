import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

/** Huruf latin, angka, spasi, dan simbol keyboard biasa (ASCII 0x20-0x7E). */
export const PASSWORD_PATTERN = /^[\x20-\x7E]+$/;
export const PASSWORD_MIN = 8;
/** bcrypt hanya membaca 72 byte pertama; karena hanya ASCII, 72 karakter = 72 byte. */
export const PASSWORD_MAX = 72;

const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class EmailDto {
  @Transform(normalizeEmail)
  @IsString()
  @MaxLength(254)
  @IsEmail({}, { message: 'email must be a valid email address' })
  email: string;
}

/** Aturan password baru: dipakai saat register dan reset password. */
function NewPassword(field: string): PropertyDecorator {
  return (target, key) => {
    IsString()(target, key);
    Length(PASSWORD_MIN, PASSWORD_MAX, {
      message: `${field} must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters`,
    })(target, key);
    Matches(PASSWORD_PATTERN, {
      message: `${field} may only contain latin letters, digits, and keyboard symbols`,
    })(target, key);
  };
}

const CODE_PATTERN = /^\d{6}$/;
const CODE_MESSAGE = 'code must be 6 digits';

export class RegisterDto extends EmailDto {
  @NewPassword('password')
  password: string;
}

/** Password lama hanya dibandingkan dengan hash, jadi cukup dibatasi panjangnya. */
export class LoginDto extends EmailDto {
  @IsString()
  @Length(1, PASSWORD_MAX)
  password: string;
}

export class VerifyEmailDto extends EmailDto {
  @IsString()
  @Matches(CODE_PATTERN, { message: CODE_MESSAGE })
  code: string;

  // Hanya dibandingkan dengan password saat register, jadi cukup dibatasi panjangnya.
  @IsString()
  @Length(1, PASSWORD_MAX)
  password: string;
}

export class ResendCodeDto extends EmailDto {}

export class ForgotPasswordDto extends EmailDto {}

export class VerifyResetCodeDto extends EmailDto {
  @IsString()
  @Matches(CODE_PATTERN, { message: CODE_MESSAGE })
  code: string;
}

/** Token acak base64url; batas panjang hanya supaya input aneh tidak sampai ke Redis atau database. */
const TOKEN_MAX = 200;

export class ResetPasswordDto {
  @IsString()
  @Length(1, TOKEN_MAX)
  resetToken: string;

  @NewPassword('newPassword')
  newPassword: string;
}

/** Web mengirim refresh token lewat cookie, jadi body boleh kosong. Mobile wajib mengirimnya. */
export class RefreshTokenDto {
  @IsOptional()
  @IsString()
  @Length(1, TOKEN_MAX)
  refreshToken?: string;
}
