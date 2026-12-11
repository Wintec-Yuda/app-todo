import { Controller, Get, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface HealthResponse {
  status: 'ok';
  database: 'ok';
}

/** GET /health (tanpa /v1): dipakai Docker, CI, dan untuk cek manual. */
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(): Promise<HealthResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      // Detail error hanya ke log server, tidak dikirim ke client.
      this.logger.error(`Database tidak bisa dihubungi: ${(error as Error).message}`);
      throw new ServiceUnavailableException({ status: 'error', database: 'error' });
    }
    return { status: 'ok', database: 'ok' };
  }
}
