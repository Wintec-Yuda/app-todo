import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './env.js';

/** Konfigurasi yang sama untuk API dan worker. */
export const AppConfigModule = ConfigModule.forRoot({
  isGlobal: true,
  // Saat ngoding .env ada di folder utama repo; di Docker dan CI nilainya dari environment.
  envFilePath: ['../../.env'],
  validate: validateEnv,
});
