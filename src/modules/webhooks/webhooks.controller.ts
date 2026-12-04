import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { WebhookPayloadDto } from './dto/webhook-payload.dto';
import { WebhooksService } from './webhooks.service';

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(
    private readonly webhooksService: WebhooksService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('juntos-se-faz')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Receber webhook de pagamento Juntos Se Faz',
    description:
      'Recebe eventos de pagamento do gateway. Exige o header x-webhook-secret valido. O processamento e idempotente por eventId: eventos duplicados sao reconhecidos sem alterar o pagamento novamente.',
  })
  @ApiHeader({
    name: 'x-webhook-secret',
    description: 'Segredo compartilhado para autenticacao do webhook',
    required: true,
  })
  @ApiOkResponse({ description: 'Webhook recebido e processado (ou identificado como duplicado/ignorado)' })
  @ApiBadRequestResponse({ description: 'Payload de webhook invalido' })
  @ApiUnauthorizedResponse({ description: 'Segredo do webhook ausente ou invalido' })
  async handleJuntosSeFazWebhook(
    @Headers('x-webhook-secret') webhookSecret: string | undefined,
    @Body() dto: WebhookPayloadDto,
  ) {
    const expectedSecret = this.configService.getOrThrow<string>(
      'JUNTOS_SE_FAZ_WEBHOOK_SECRET',
    );

    if (!webhookSecret || webhookSecret !== expectedSecret) {
      throw new UnauthorizedException('Invalid webhook secret');
    }

    return this.webhooksService.processJuntosSeFazWebhook(dto);
  }
}
