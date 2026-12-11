import { RequestMethod, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import type { Env } from './config/env.js';

/** Batas body JSON, sesuai docs/keamanan.md. */
export const JSON_BODY_LIMIT = '100kb';

/**
 * Keamanan dasar yang berlaku untuk semua endpoint.
 * Dipakai oleh main.ts dan test, supaya yang dites sama dengan yang dijalankan.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.disable('x-powered-by');
  app.use(helmet());
  app.enableCors({
    // Daftar (bukan string) supaya header CORS hanya dikirim ke alamat web, bukan ke origin lain.
    origin: [config.get('WEB_ORIGIN', { infer: true })],
    credentials: true,
  });
  // Membaca cookie token web (docs/auth.md). Cookie tidak ditandatangani; isinya sudah token.
  app.use(cookieParser());
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
  app.useBodyParser('urlencoded', { limit: JSON_BODY_LIMIT, extended: false });
  app.setGlobalPrefix('v1', {
    exclude: [{ path: 'health', method: RequestMethod.GET }],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
}
