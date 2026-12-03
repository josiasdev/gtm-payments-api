import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator';
import { AppService } from './app.service';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Check API, database and gateway health' })
  @ApiOkResponse({
    description: 'Health check passed',
    schema: {
      example: {
        status: 'ok',
        checks: { database: 'up', gateway: 'up' },
        timestamp: '2026-12-03T13:00:00.000Z',
      },
    },
  })
  @ApiServiceUnavailableResponse({ description: 'One or more dependencies are down' })
  getHealth() {
    return this.appService.getHealth();
  }
}
