import { Test, TestingModule } from '@nestjs/testing';
import { PaymentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { WebhooksService } from './webhooks.service';

describe('WebhooksService', () => {
  let service: WebhooksService;
  let tx: {
    webhookEvent: { findUnique: jest.Mock; create: jest.Mock };
    payment: { findUnique: jest.Mock; update: jest.Mock };
  };
  let prisma: { $transaction: jest.Mock };

  const baseDto = {
    eventId: 'evt_1',
    externalId: 'ext_1',
    eventType: 'payment.updated',
    status: 'approved',
  };

  const basePayment = {
    id: 'pay_local_1',
    externalId: 'ext_1',
    status: PaymentStatus.PENDING,
    paidAt: null,
  };

  beforeEach(async () => {
    tx = {
      webhookEvent: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      payment: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    prisma = {
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(WebhooksService);
  });

  it('processes a valid webhook and updates payment to PAID', async () => {
    tx.webhookEvent.findUnique.mockResolvedValue(null);
    tx.payment.findUnique.mockResolvedValue(basePayment);
    tx.webhookEvent.create.mockResolvedValue({ id: 'evt_db_1' });
    tx.payment.update.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.PAID,
    });

    const result = await service.processJuntosSeFazWebhook(baseDto);

    expect(result).toEqual({ received: true });
    expect(tx.webhookEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventId: 'evt_1',
        externalId: 'ext_1',
        eventType: 'payment.updated',
      }),
    });
    expect(tx.payment.update).toHaveBeenCalledWith({
      where: { id: 'pay_local_1' },
      data: expect.objectContaining({
        status: PaymentStatus.PAID,
        paidAt: expect.any(Date),
      }),
    });
  });

  it('returns duplicated when eventId already exists without altering state', async () => {
    tx.webhookEvent.findUnique.mockResolvedValue({ id: 'evt_db_1' });

    const result = await service.processJuntosSeFazWebhook(baseDto);

    expect(result).toEqual({ received: true, duplicated: true });
    expect(tx.webhookEvent.create).not.toHaveBeenCalled();
    expect(tx.payment.findUnique).not.toHaveBeenCalled();
    expect(tx.payment.update).not.toHaveBeenCalled();
  });

  it.each([
    PaymentStatus.PAID,
    PaymentStatus.CANCELED,
    PaymentStatus.FAILED,
    PaymentStatus.EXPIRED,
  ])(
    'ignores regressive transition when payment is already final (%s)',
    async (status) => {
      tx.webhookEvent.findUnique.mockResolvedValue(null);
      tx.payment.findUnique.mockResolvedValue({ ...basePayment, status });
      tx.webhookEvent.create.mockResolvedValue({ id: 'evt_db_1' });

      const result = await service.processJuntosSeFazWebhook({
        ...baseDto,
        status: 'approved',
      });

      expect(result).toEqual({
        received: true,
        ignored: true,
        reason: 'final_state',
      });
      expect(tx.webhookEvent.create).toHaveBeenCalled();
      expect(tx.payment.update).not.toHaveBeenCalled();
    },
  );
});
