/**
 * Memeriksa variabel environment saat aplikasi mulai.
 * Kalau ada yang kurang, aplikasi berhenti dengan pesan yang menyebut nama variabelnya (tanpa isinya).
 * Dipakai API dan worker.
 */
export interface Env {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  WEB_ORIGIN: string;
  REDIS_URL: string;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  MAIL_FROM: string;
}

const MIN_JWT_SECRET_LENGTH = 32;

export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];
  const str = (key: string): string => {
    const value = raw[key];
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${key} wajib diisi`);
      return '';
    }
    return value.trim();
  };
  const optional = (key: string): string | undefined => {
    const value = raw[key];
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
  };
  const port = (key: string, fallback: number): number => {
    const value = Number(raw[key] ?? fallback);
    if (!Number.isInteger(value) || value <= 0 || value > 65535) {
      errors.push(`${key} tidak valid`);
    }
    return value;
  };

  const databaseUrl = str('DATABASE_URL');
  const jwtSecret = str('JWT_SECRET');
  const webOrigin = str('WEB_ORIGIN');
  const redisUrl = str('REDIS_URL');
  const smtpHost = str('SMTP_HOST');
  const mailFrom = str('MAIL_FROM');

  if (databaseUrl && !/^postgres(ql)?:\/\//.test(databaseUrl)) {
    errors.push('DATABASE_URL harus diawali postgresql://');
  }
  if (jwtSecret && jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    errors.push(`JWT_SECRET minimal ${MIN_JWT_SECRET_LENGTH} karakter`);
  }
  if (webOrigin) {
    try {
      new URL(webOrigin);
    } catch {
      errors.push('WEB_ORIGIN harus berupa alamat lengkap, contoh http://localhost:3001');
    }
  }
  if (redisUrl && !/^rediss?:\/\//.test(redisUrl)) {
    errors.push('REDIS_URL harus diawali redis://');
  }

  const appPort = port('PORT', 3000);
  const smtpPort = port('SMTP_PORT', 1025);

  if (errors.length > 0) {
    throw new Error(`Konfigurasi .env salah:\n- ${errors.join('\n- ')}`);
  }

  return {
    NODE_ENV: typeof raw.NODE_ENV === 'string' ? raw.NODE_ENV : 'development',
    PORT: appPort,
    DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret,
    WEB_ORIGIN: webOrigin,
    REDIS_URL: redisUrl,
    SMTP_HOST: smtpHost,
    SMTP_PORT: smtpPort,
    SMTP_USER: optional('SMTP_USER'),
    SMTP_PASSWORD: optional('SMTP_PASSWORD'),
    MAIL_FROM: mailFrom,
  };
}
