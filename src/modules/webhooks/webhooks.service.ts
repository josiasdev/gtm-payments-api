import { Injectable } from '@nestjs/common';
import { PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { isFinalPaymentStatus } from '../payments/payment-state-machine';
import { WebhookPayloadDto } from './dto/webhook-payload.dto';

export interface WebhookProcessResult {
  received: true;
  duplicated?: boolean;
  ignored?: boolean;
  reason?: string;
}

@Injectable()
export class WebhooksService {
  constructor(private readonly prisma: PrismaService) {}

  async processJuntosSeFazWebhook(
    dto: WebhookPayloadDto,
  ): Promise<WebhookProcessResult> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingEvent = await tx.webhookEvent.findUnique({
          where: { eventId: dto.eventId },
        });

        if (existingEvent) {
          return { received: true, duplicated: true };
        }

        const payment = await tx.payment.findUnique({
          where: { externalId: dto.externalId },
        });

        await tx.webhookEvent.create({
          data: {
            eventId: dto.eventId,
            externalId: dto.externalId,
            eventType: dto.eventType,
            payload: dto as unknown as Prisma.InputJsonValue,
          },
        });

        if (!payment) {
          return { received: true, ignored: true, reason: 'payment_not_found' };
        }

        if (isFinalPaymentStatus(payment.status)) {
          return { received: true, ignored: true, reason: 'final_state' };
        }

        const mappedStatus = this.mapWebhookStatus(dto.status);
        if (!mappedStatus) {
          return { received: true, ignored: true, reason: 'unmapped_status' };
        }

        const updateData: Prisma.PaymentUpdateInput = {
          status: mappedStatus,
        };

        if (mappedStatus === PaymentStatus.PAID) {
          updateData.paidAt = payment.paidAt ?? new Date();
        }

        await tx.payment.update({
          where: { id: payment.id },
          data: updateData,
        });

        return { received: true };
      });
    } catch (error) {
      if (this.isPrismaUniqueViolation(error)) {
        return { received: true, duplicated: true };
      }
      throw error;
    }
  }

  private mapWebhookStatus(status: string): PaymentStatus | null {
    const normalized = status.trim().toLowerCase();
    const map: Record<string, PaymentStatus> = {
      approved: PaymentStatus.PAID,
      declined: PaymentStatus.FAILED,
      failed: PaymentStatus.FAILED,
      canceled: PaymentStatus.CANCELED,
      expired: PaymentStatus.EXPIRED,
    };

    return map[normalized] ?? null;
  }

  private isPrismaUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 'P2002'
    );
  }
}
