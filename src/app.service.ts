import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JuntosSeFazGatewayService } from './modules/gateway/juntos-se-faz.gateway.service';
import { PrismaService } from './prisma/prisma.service';

@Injectable()
export class AppService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gatewayService: JuntosSeFazGatewayService,
  ) {}

  getHello(): string {
    return 'Hello World!';
  }

  async getHealth() {
    const checks = {
      database: 'up',
      gateway: 'up',
    };

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      checks.database = 'down';
    }

    try {
      await this.gatewayService.checkHealth();
    } catch {
      checks.gateway = 'down';
    }

    const healthy = checks.database === 'up' && checks.gateway === 'up';
    const response = {
      status: healthy ? 'ok' : 'degraded',
      checks,
      timestamp: new Date().toISOString(),
    };

    if (!healthy) {
      throw new ServiceUnavailableException(response);
    }

    return response;
  }
}
