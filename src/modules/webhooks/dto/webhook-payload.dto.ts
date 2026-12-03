import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';

export class WebhookPayloadDto {
  @ApiProperty({
    description: 'Identificador único do evento de webhook',
    example: 'evt_123456',
  })
  @IsString()
  @IsNotEmpty()
  eventId: string;

  @ApiProperty({
    description: 'Identificador externo do pagamento no gateway',
    example: 'pay_123456',
  })
  @IsString()
  @IsNotEmpty()
  externalId: string;

  @ApiProperty({
    description: 'Tipo do evento recebido',
    example: 'payment.updated',
  })
  @IsString()
  @IsNotEmpty()
  eventType: string;

  @ApiProperty({
    description: 'Status do pagamento informado pelo gateway',
    example: 'approved',
  })
  @IsString()
  @IsNotEmpty()
  status: string;

  @ApiPropertyOptional({
    description: 'Dados adicionais do evento',
    example: { reason: 'manual_review' },
  })
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}
