import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { DEFAULT_ERROR_CODES, httpStatusName } from './api-exception.js';

/**
 * Menyamakan bentuk semua error: { statusCode, code, message, error }.
 * Error yang bukan HttpException dijawab 500 tanpa detail; detailnya hanya ke log server.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const body: Record<string, unknown> =
        typeof raw === 'string'
          ? { statusCode: status, message: raw, error: httpStatusName(status) }
          : { ...(raw as Record<string, unknown>) };

      // Bentuk khusus tanpa statusCode (misalnya /health) dibiarkan apa adanya.
      if ('statusCode' in body && !('code' in body)) {
        body.code = DEFAULT_ERROR_CODES[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : httpStatusName(status).toUpperCase().replaceAll(' ', '_'));
        if (status === HttpStatus.TOO_MANY_REQUESTS) body.message = 'Too many requests';
      }
      res.status(status).json(orderKeys(body));
      return;
    }

    // Hanya nama dan stack; body request (yang bisa berisi password atau kode) tidak ditulis.
    const err = exception as Error;
    this.logger.error(`${err?.name ?? 'Error'}: ${err?.message ?? String(exception)}`, err?.stack);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      error: 'Internal Server Error',
    });
  }
}

function orderKeys(body: Record<string, unknown>): Record<string, unknown> {
  if (!('statusCode' in body)) return body;
  const { statusCode, code, message, error, ...rest } = body;
  return { statusCode, code, message, error, ...rest };
}
