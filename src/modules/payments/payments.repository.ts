import { Injectable } from '@nestjs/common';
import { Payment, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface CreatePaymentRecordInput {
  idempotencyKey: string;
  orderReference: string;
  customerName: string;
  customerDocument: string;
  customerEmail: string;
  amountCents: number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  externalId?: string | null;
  paymentUrl?: string | null;
  pixCopyPaste?: string | null;
  gatewayResponse?: Prisma.InputJsonValue | null;
}

export interface ListPaymentsFilter {
  status?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  orderReference?: string;
  page: number;
  limit: number;
}

export interface PaginatedPaymentsResult {
  data: Payment[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreatePaymentRecordInput): Promise<Payment> {
    return this.prisma.payment.create({
      data: {
        idempotencyKey: data.idempotencyKey,
        orderReference: data.orderReference,
        customerName: data.customerName,
        customerDocument: data.customerDocument,
        customerEmail: data.customerEmail,
        amountCents: data.amountCents,
        paymentMethod: data.paymentMethod,
        status: data.status,
        externalId: data.externalId ?? null,
        paymentUrl: data.paymentUrl ?? null,
        pixCopyPaste: data.pixCopyPaste ?? null,
        gatewayResponse: data.gatewayResponse ?? Prisma.DbNull,
      },
    });
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<Payment | null> {
    return this.prisma.payment.findUnique({ where: { idempotencyKey } });
  }

  async findById(id: string): Promise<Payment | null> {
    return this.prisma.payment.findUnique({ where: { id } });
  }

  async findAll(filter: ListPaymentsFilter): Promise<PaginatedPaymentsResult> {
    const where: Prisma.PaymentWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.paymentMethod ? { paymentMethod: filter.paymentMethod } : {}),
      ...(filter.orderReference
        ? { orderReference: { contains: filter.orderReference, mode: 'insensitive' } }
        : {}),
    };

    const page = filter.page;
    const limit = filter.limit;
    const skip = (page - 1) * limit;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.payment.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }

  async updateById(
    id: string,
    data: Prisma.PaymentUpdateInput,
  ): Promise<Payment> {
    return this.prisma.payment.update({ where: { id }, data });
  }
}
