import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';

export const SIMULATE_STATUSES = [
  'pending',
  'approved',
  'declined',
  'failed',
] as const;

export type SimulateStatus = (typeof SIMULATE_STATUSES)[number];

export class CreatePaymentDto {
  @ApiProperty({
    description: 'Chave de idempotência para evitar cobranças duplicadas',
    example: 'idem-key-12345',
  })
  @IsString()
  @IsNotEmpty()
  idempotencyKey: string;

  @ApiProperty({
    description: 'Referência do pedido no sistema de origem',
    example: 'ORDER-2026-0001',
  })
  @IsString()
  @IsNotEmpty()
  orderReference: string;

  @ApiProperty({
    description: 'Nome completo do cliente',
    example: 'Maria Silva',
  })
  @IsString()
  @IsNotEmpty()
  customerName: string;

  @ApiProperty({
    description: 'Documento do cliente (CPF/CNPJ)',
    example: '12345678901',
  })
  @IsString()
  @IsNotEmpty()
  customerDocument: string;

  @ApiProperty({
    description: 'E-mail do cliente',
    example: 'maria.silva@example.com',
  })
  @IsEmail()
  customerEmail: string;

  @ApiProperty({
    description: 'Valor do pagamento em centavos (inteiro positivo)',
    example: 15050,
    minimum: 1,
  })
  @IsInt()
  @IsPositive()
  amountCents: number;

  @ApiProperty({
    description: 'Método de pagamento',
    enum: PaymentMethod,
    example: PaymentMethod.PIX,
  })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({
    description:
      'Status simulado no gateway sandbox (pending, approved, declined, failed)',
    enum: SIMULATE_STATUSES,
    example: 'pending',
  })
  @IsOptional()
  @IsIn(SIMULATE_STATUSES)
  simulateStatus?: SimulateStatus;
}
