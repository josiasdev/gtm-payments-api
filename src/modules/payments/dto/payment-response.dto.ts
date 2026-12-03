import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, PaymentStatus } from '@prisma/client';

export class PaymentResponseDto {
  @ApiProperty({ example: 'b3b1c2d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d' })
  id: string;

  @ApiProperty({ example: 'idem-key-12345' })
  idempotencyKey: string;

  @ApiPropertyOptional({ example: 'pay_123456', nullable: true })
  externalId: string | null;

  @ApiProperty({ example: 'ORDER-2026-0001' })
  orderReference: string;

  @ApiProperty({ example: 'Maria Silva' })
  customerName: string;

  @ApiProperty({ example: '12345678901' })
  customerDocument: string;

  @ApiProperty({ example: 'maria.silva@example.com' })
  customerEmail: string;

  @ApiProperty({ example: 15050, description: 'Valor em centavos' })
  amountCents: number;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.PIX })
  paymentMethod: PaymentMethod;

  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PENDING })
  status: PaymentStatus;

  @ApiPropertyOptional({ example: null, nullable: true })
  paymentUrl: string | null;

  @ApiPropertyOptional({ example: '000201...', nullable: true })
  pixCopyPaste: string | null;

  @ApiPropertyOptional({
    description: 'Resposta bruta do gateway',
    example: { id: 'pay_123456', status: 'pending' },
    nullable: true,
  })
  gatewayResponse: unknown;

  @ApiPropertyOptional({ example: null, nullable: true })
  paidAt: Date | null;

  @ApiProperty({ example: '2026-12-03T13:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-03T13:00:00.000Z' })
  updatedAt: Date;
}

export class PaginatedPaymentsResponseDto {
  @ApiProperty({ type: [PaymentResponseDto] })
  data: PaymentResponseDto[];

  @ApiProperty({
    example: {
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    },
  })
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
