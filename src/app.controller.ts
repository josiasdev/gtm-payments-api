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
  @ApiOperation({
    summary: 'Mensagem inicial da API',
    description: 'Endpoint simples para confirmar que a API esta respondendo.',
  })
  @ApiOkResponse({ description: 'API respondendo' })
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('health')
  @ApiOperation({
    summary: 'Verificar saude da API e dependencias',
    description:
      'Verifica a disponibilidade da API, do banco de dados e do gateway Juntos Se Faz. Retorna 200 quando tudo estiver ok ou 503 quando alguma dependencia estiver indisponivel.',
  })
  @ApiOkResponse({
    description: 'Verificacao de saude concluida com sucesso',
    schema: {
      example: {
        status: 'ok',
        checks: { database: 'up', gateway: 'up' },
        timestamp: '2026-12-03T13:00:00.000Z',
      },
    },
  })
  @ApiServiceUnavailableResponse({ description: 'Uma ou mais dependencias indisponiveis' })
  getHealth() {
    return this.appService.getHealth();
  }
}
