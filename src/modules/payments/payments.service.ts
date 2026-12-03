import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Payment, PaymentStatus, Prisma } from '@prisma/client';
import { JuntosSeFazGatewayService } from '../gateway/juntos-se-faz.gateway.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';
import { canCancelPayment, isFinalPaymentStatus } from './payment-state-machine';
import { PaymentsRepository } from './payments.repository';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly gatewayService: JuntosSeFazGatewayService,
  ) {}

  async create(dto: CreatePaymentDto): Promise<Payment> {
    const existing = await this.paymentsRepository.findByIdempotencyKey(
      dto.idempotencyKey,
    );
    if (existing) {
      return existing;
    }

    const amount = dto.amountCents / 100;
    const gatewayPayment = await this.gatewayService.createPayment({
      amount,
      currency: 'BRL',
      reference: dto.orderReference,
      method: dto.paymentMethod.toLowerCase(),
      ...(dto.simulateStatus ? { status: dto.simulateStatus } : {}),
    });

    const status = this.mapGatewayStatus(gatewayPayment.status);

    try {
      return await this.paymentsRepository.create({
        idempotencyKey: dto.idempotencyKey,
        orderReference: dto.orderReference,
        customerName: dto.customerName,
        customerDocument: dto.customerDocument,
        customerEmail: dto.customerEmail,
        amountCents: dto.amountCents,
        paymentMethod: dto.paymentMethod,
        status,
        externalId: gatewayPayment.id ?? null,
        pixCopyPaste: gatewayPayment.pix_code ?? null,
        gatewayResponse: gatewayPayment as unknown as Prisma.InputJsonValue,
      });
    } catch (error) {
      if (this.isPrismaUniqueViolation(error)) {
        const raced = await this.paymentsRepository.findByIdempotencyKey(
          dto.idempotencyKey,
        );
        if (raced) {
          return raced;
        }
      }
      throw error;
    }
  }

  async findAll(query: ListPaymentsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const result = await this.paymentsRepository.findAll({
      status: query.status,
      paymentMethod: query.paymentMethod,
      orderReference: query.orderReference,
      page,
      limit,
    });

    return {
      data: result.data,
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  }

  async findOne(id: string): Promise<Payment> {
    const payment = await this.paymentsRepository.findById(id);
    if (!payment) {
      throw new NotFoundException(`Payment ${id} not found`);
    }

    if (isFinalPaymentStatus(payment.status) || !payment.externalId) {
      return payment;
    }

    const gatewayPayment = await this.gatewayService.getPaymentById(
      payment.externalId,
      payment.orderReference,
    );
    const mappedStatus = this.mapGatewayStatus(gatewayPayment.status);

    if (
      mappedStatus !== payment.status ||
      gatewayPayment.pix_code !== payment.pixCopyPaste
    ) {
      return this.paymentsRepository.updateById(payment.id, {
        status: mappedStatus,
        pixCopyPaste: gatewayPayment.pix_code ?? payment.pixCopyPaste,
        gatewayResponse: gatewayPayment as unknown as Prisma.InputJsonValue,
        ...(mappedStatus === PaymentStatus.PAID && !payment.paidAt
          ? { paidAt: new Date() }
          : {}),
      });
    }

    return payment;
  }

  async getGatewayBalance() {
    return this.gatewayService.getBalance();
  }

  async cancel(id: string): Promise<Payment> {
    const payment = await this.paymentsRepository.findById(id);
    if (!payment) {
      throw new NotFoundException(`Payment ${id} not found`);
    }

    if (!canCancelPayment(payment.status)) {
      throw new UnprocessableEntityException(
        `Payment ${id} cannot be canceled from status ${payment.status}`,
      );
    }

    await this.gatewayService.refundPayment({
      amount: payment.amountCents / 100,
      currency: 'BRL',
      reference: payment.orderReference,
      method: payment.paymentMethod.toLowerCase(),
    });

    return this.paymentsRepository.updateById(payment.id, {
      status: PaymentStatus.CANCELED,
    });
  }

  private mapGatewayStatus(status: string | undefined): PaymentStatus {
    const normalized = (status ?? '').toLowerCase();
    const map: Record<string, PaymentStatus> = {
      pending: PaymentStatus.PENDING,
      processing: PaymentStatus.PROCESSING,
      approved: PaymentStatus.PAID,
      paid: PaymentStatus.PAID,
      declined: PaymentStatus.FAILED,
      failed: PaymentStatus.FAILED,
      canceled: PaymentStatus.CANCELED,
      cancelled: PaymentStatus.CANCELED,
      refunded: PaymentStatus.CANCELED,
      expired: PaymentStatus.EXPIRED,
    };

    return map[normalized] ?? PaymentStatus.PENDING;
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
