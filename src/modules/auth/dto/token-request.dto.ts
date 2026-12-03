import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class TokenRequestDto {
  @ApiProperty({
    example: 'demo-client',
    description: 'Client identifier for demo authentication',
  })
  @IsString()
  @IsNotEmpty()
  clientId: string;

  @ApiProperty({
    example: 'demo-api-key',
    description: 'API key for demo authentication',
  })
  @IsString()
  @IsNotEmpty()
  apiKey: string;
}
