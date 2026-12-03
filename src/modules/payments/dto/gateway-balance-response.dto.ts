import { ApiPropertyOptional } from '@nestjs/swagger';

export class GatewayBalanceResponseDto {
  @ApiPropertyOptional({ example: 1000.5 })
  available?: number;

  @ApiPropertyOptional({ example: 'BRL' })
  currency?: string;

  [key: string]: unknown;
}
