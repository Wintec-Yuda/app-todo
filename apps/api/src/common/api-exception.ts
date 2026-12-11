import { HttpException, HttpStatus } from '@nestjs/common';

/** Kode error yang dikirim ke client (docs/api.md, "Format error"). Client menerjemahkannya. */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_CODE'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHORIZED'
  | 'EMAIL_NOT_VERIFIED'
  | 'NOT_FOUND'
  | 'TASK_NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'PAYLOAD_TOO_LARGE'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_ERROR';

/** Kode bawaan untuk error yang tidak membawa kode sendiri (validasi, throttler, route tidak ada). */
export const DEFAULT_ERROR_CODES: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'PAYLOAD_TOO_LARGE',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_ERROR',
};

/** Error dengan bentuk bawaan NestJS ditambah `code`. */
export class ApiException extends HttpException {
  constructor(status: HttpStatus, code: ErrorCode, message: string) {
    super(
      { statusCode: status, code, message, error: httpStatusName(status) },
      status,
    );
  }
}

export function httpStatusName(status: number): string {
  const key = HttpStatus[status];
  if (!key) return 'Error';
  return key
    .toLowerCase()
    .split('_')
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}
