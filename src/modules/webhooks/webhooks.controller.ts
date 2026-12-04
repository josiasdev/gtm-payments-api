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
  @ApiOperation({ summary: 'Receive Juntos Se Faz payment webhook' })
  @ApiHeader({
    name: 'x-webhook-secret',
    description: 'Shared secret for webhook authentication',
    required: true,
  })
  @ApiOkResponse({ description: 'Webhook received' })
  @ApiBadRequestResponse({ description: 'Invalid webhook payload' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid webhook secret' })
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
