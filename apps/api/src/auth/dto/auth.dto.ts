import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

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

export class RegisterDto extends EmailDto {
  @IsString()
  @Length(PASSWORD_MIN, PASSWORD_MAX, {
    message: `password must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters`,
  })
  @Matches(PASSWORD_PATTERN, {
    message: 'password may only contain latin letters, digits, and keyboard symbols',
  })
  password: string;
}

export class VerifyEmailDto extends EmailDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code: string;

  // Hanya dibandingkan dengan password saat register, jadi cukup dibatasi panjangnya.
  @IsString()
  @Length(1, PASSWORD_MAX)
  password: string;
}

export class ResendCodeDto extends EmailDto {}
