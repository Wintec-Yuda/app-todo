/**
 * Memeriksa variabel environment saat aplikasi mulai.
 * Kalau ada yang kurang, aplikasi berhenti dengan pesan yang menyebut nama variabelnya (tanpa isinya).
 */
export interface Env {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  WEB_ORIGIN: string;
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

  const databaseUrl = str('DATABASE_URL');
  const jwtSecret = str('JWT_SECRET');
  const webOrigin = str('WEB_ORIGIN');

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

  const port = Number(raw.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    errors.push('PORT tidak valid');
  }

  if (errors.length > 0) {
    throw new Error(`Konfigurasi .env salah:\n- ${errors.join('\n- ')}`);
  }

  return {
    NODE_ENV: typeof raw.NODE_ENV === 'string' ? raw.NODE_ENV : 'development',
    PORT: port,
    DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret,
    WEB_ORIGIN: webOrigin,
  };
}
