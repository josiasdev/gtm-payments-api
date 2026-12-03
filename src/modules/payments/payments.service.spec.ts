import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { JuntosSeFazGatewayService } from '../gateway/juntos-se-faz.gateway.service';
import { PaymentsRepository } from './payments.repository';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let repository: {
    create: jest.Mock;
    findByIdempotencyKey: jest.Mock;
    findById: jest.Mock;
    findAll: jest.Mock;
    updateById: jest.Mock;
  };
  let gateway: {
    createPayment: jest.Mock;
    getPaymentById: jest.Mock;
    refundPayment: jest.Mock;
    getBalance: jest.Mock;
  };

  const basePayment = {
    id: 'pay_local_1',
    idempotencyKey: 'idem-1',
    externalId: 'ext_1',
    orderReference: 'ORDER-1',
    customerName: 'Maria Silva',
    customerDocument: '12345678901',
    customerEmail: 'maria@example.com',
    amountCents: 15050,
    paymentMethod: PaymentMethod.PIX,
    status: PaymentStatus.PENDING,
    paymentUrl: null,
    pixCopyPaste: '000201...',
    gatewayResponse: { id: 'ext_1', status: 'pending' },
    paidAt: null,
    createdAt: new Date('2026-12-03T13:00:00.000Z'),
    updatedAt: new Date('2026-12-03T13:00:00.000Z'),
  };

  beforeEach(async () => {
    repository = {
      create: jest.fn(),
      findByIdempotencyKey: jest.fn(),
      findById: jest.fn(),
      findAll: jest.fn(),
      updateById: jest.fn(),
    };
    gateway = {
      createPayment: jest.fn(),
      getPaymentById: jest.fn(),
      refundPayment: jest.fn(),
      getBalance: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PaymentsRepository, useValue: repository },
        { provide: JuntosSeFazGatewayService, useValue: gateway },
      ],
    }).compile();

    service = module.get(PaymentsService);
  });

  it('returns existing payment when idempotency key already exists', async () => {
    repository.findByIdempotencyKey.mockResolvedValue(basePayment);

    const result = await service.create({
      idempotencyKey: 'idem-1',
      orderReference: 'ORDER-1',
      customerName: 'Maria Silva',
      customerDocument: '12345678901',
      customerEmail: 'maria@example.com',
      amountCents: 15050,
      paymentMethod: PaymentMethod.PIX,
    });

    expect(result).toEqual(basePayment);
    expect(gateway.createPayment).not.toHaveBeenCalled();
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('creates a new payment through gateway and persists external data', async () => {
    repository.findByIdempotencyKey.mockResolvedValue(null);
    gateway.createPayment.mockResolvedValue({
      id: 'ext_1',
      status: 'pending',
      pix_code: '000201...',
      created_at: '2026-12-03T13:00:00Z',
    });
    repository.create.mockResolvedValue(basePayment);

    const result = await service.create({
      idempotencyKey: 'idem-1',
      orderReference: 'ORDER-1',
      customerName: 'Maria Silva',
      customerDocument: '12345678901',
      customerEmail: 'maria@example.com',
      amountCents: 15050,
      paymentMethod: PaymentMethod.PIX,
      simulateStatus: 'pending',
    });

    expect(gateway.createPayment).toHaveBeenCalledWith({
      amount: 150.5,
      currency: 'BRL',
      reference: 'ORDER-1',
      method: 'pix',
      status: 'pending',
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: 'idem-1',
        externalId: 'ext_1',
        pixCopyPaste: '000201...',
        status: PaymentStatus.PENDING,
        amountCents: 15050,
      }),
    );
    expect(result).toEqual(basePayment);
  });

  it.each([
    PaymentStatus.PAID,
    PaymentStatus.FAILED,
    PaymentStatus.CANCELED,
    PaymentStatus.EXPIRED,
  ])('rejects cancellation when payment status is final (%s)', async (status) => {
    repository.findById.mockResolvedValue({ ...basePayment, status });

    await expect(service.cancel(basePayment.id)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(gateway.refundPayment).not.toHaveBeenCalled();
    expect(repository.updateById).not.toHaveBeenCalled();
  });

  it('cancels a non-final payment and updates status to CANCELED', async () => {
    repository.findById.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.PENDING,
    });
    gateway.refundPayment.mockResolvedValue({ id: 'ref_1' });
    repository.updateById.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.CANCELED,
    });

    const result = await service.cancel(basePayment.id);

    expect(gateway.refundPayment).toHaveBeenCalledWith({
      amount: 150.5,
      currency: 'BRL',
      reference: 'ORDER-1',
      method: 'pix',
    });
    expect(repository.updateById).toHaveBeenCalledWith(basePayment.id, {
      status: PaymentStatus.CANCELED,
    });
    expect(result.status).toBe(PaymentStatus.CANCELED);
  });

  it('throws NotFoundException when canceling unknown payment', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.cancel('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
