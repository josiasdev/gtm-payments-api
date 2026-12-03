import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PaymentStatus } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Webhooks (e2e)', () => {
  let app: INestApplication<App>;

  const tx = {
    webhookEvent: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    payment: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const prismaMock = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };

  const payload = {
    eventId: 'evt_1',
    externalId: 'ext_1',
    eventType: 'payment.updated',
    status: 'approved',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (callback: (client: typeof tx) => unknown) => callback(tx),
    );

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /webhooks/juntos-se-faz processes a valid webhook (200)', async () => {
    tx.webhookEvent.findUnique.mockResolvedValue(null);
    tx.payment.findUnique.mockResolvedValue({
      id: 'pay_local_1',
      status: PaymentStatus.PENDING,
      paidAt: null,
    });
    tx.webhookEvent.create.mockResolvedValue({ id: 'evt_db_1' });
    tx.payment.update.mockResolvedValue({ id: 'pay_local_1' });

    const response = await request(app.getHttpServer())
      .post('/webhooks/juntos-se-faz')
      .set('x-webhook-secret', 'test-webhook-secret')
      .send(payload)
      .expect(200);

    expect(response.body).toEqual({ received: true });
    expect(tx.payment.update).toHaveBeenCalledWith({
      where: { id: 'pay_local_1' },
      data: expect.objectContaining({
        status: PaymentStatus.PAID,
        paidAt: expect.any(Date),
      }),
    });
  });

  it('POST /webhooks/juntos-se-faz returns 401 when secret is invalid', async () => {
    await request(app.getHttpServer())
      .post('/webhooks/juntos-se-faz')
      .set('x-webhook-secret', 'wrong-secret')
      .send(payload)
      .expect(401);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('POST /webhooks/juntos-se-faz returns duplicated for same eventId (idempotency)', async () => {
    tx.webhookEvent.findUnique.mockResolvedValue({ id: 'evt_db_1' });

    const response = await request(app.getHttpServer())
      .post('/webhooks/juntos-se-faz')
      .set('x-webhook-secret', 'test-webhook-secret')
      .send(payload)
      .expect(200);

    expect(response.body).toEqual({ received: true, duplicated: true });
    expect(tx.webhookEvent.create).not.toHaveBeenCalled();
    expect(tx.payment.update).not.toHaveBeenCalled();
  });

  it('POST /webhooks/juntos-se-faz ignores regressive transition on final-state payment', async () => {
    tx.webhookEvent.findUnique.mockResolvedValue(null);
    tx.payment.findUnique.mockResolvedValue({
      id: 'pay_local_1',
      status: PaymentStatus.PAID,
      paidAt: new Date('2026-12-03T13:00:00.000Z'),
    });
    tx.webhookEvent.create.mockResolvedValue({ id: 'evt_db_1' });

    const response = await request(app.getHttpServer())
      .post('/webhooks/juntos-se-faz')
      .set('x-webhook-secret', 'test-webhook-secret')
      .send(payload)
      .expect(200);

    expect(response.body).toEqual({
      received: true,
      ignored: true,
      reason: 'final_state',
    });
    expect(tx.webhookEvent.create).toHaveBeenCalled();
    expect(tx.payment.update).not.toHaveBeenCalled();
  });
});
