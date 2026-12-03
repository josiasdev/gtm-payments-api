import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { JuntosSeFazGatewayService } from './../src/modules/gateway/juntos-se-faz.gateway.service';
import { PaymentsRepository } from './../src/modules/payments/payments.repository';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Payments (e2e)', () => {
  let app: INestApplication<App>;
  let accessToken: string;

  const repositoryMock = {
    create: jest.fn(),
    findByIdempotencyKey: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
    updateById: jest.fn(),
  };

  const gatewayMock = {
    createPayment: jest.fn(),
    getPaymentById: jest.fn(),
    refundPayment: jest.fn(),
    getBalance: jest.fn(),
    checkHealth: jest.fn(),
  };

  const basePayment = {
    id: '11111111-1111-4111-8111-111111111111',
    idempotencyKey: 'idem-key-12345',
    externalId: 'pay_ext_1',
    orderReference: 'ORDER-2026-0001',
    customerName: 'Maria Silva',
    customerDocument: '12345678901',
    customerEmail: 'maria.silva@example.com',
    amountCents: 15050,
    paymentMethod: PaymentMethod.PIX,
    status: PaymentStatus.PENDING,
    paymentUrl: null,
    pixCopyPaste: '000201...',
    gatewayResponse: { id: 'pay_ext_1', status: 'pending' },
    paidAt: null,
    createdAt: new Date('2026-12-03T13:00:00.000Z'),
    updatedAt: new Date('2026-12-03T13:00:00.000Z'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: jest.fn(),
        $disconnect: jest.fn(),
        $queryRaw: jest.fn(),
      })
      .overrideProvider(PaymentsRepository)
      .useValue(repositoryMock)
      .overrideProvider(JuntosSeFazGatewayService)
      .useValue(gatewayMock)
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

    const tokenResponse = await request(app.getHttpServer())
      .post('/auth/token')
      .send({ clientId: 'demo-client', apiKey: 'demo-api-key' })
      .expect(200);

    accessToken = tokenResponse.body.access_token;
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /payments creates a PIX payment (201)', async () => {
    repositoryMock.findByIdempotencyKey.mockResolvedValue(null);
    gatewayMock.createPayment.mockResolvedValue({
      id: 'pay_ext_1',
      status: 'pending',
      pix_code: '000201...',
      created_at: '2026-12-03T13:00:00Z',
    });
    repositoryMock.create.mockResolvedValue(basePayment);

    const response = await request(app.getHttpServer())
      .post('/payments')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        idempotencyKey: 'idem-key-12345',
        orderReference: 'ORDER-2026-0001',
        customerName: 'Maria Silva',
        customerDocument: '12345678901',
        customerEmail: 'maria.silva@example.com',
        amountCents: 15050,
        paymentMethod: 'PIX',
      })
      .expect(201);

    expect(response.body).toEqual(
      expect.objectContaining({
        id: basePayment.id,
        idempotencyKey: 'idem-key-12345',
        externalId: 'pay_ext_1',
        status: 'PENDING',
        paymentMethod: 'PIX',
      }),
    );
  });

  it('POST /payments returns 400 for invalid payload', async () => {
    await request(app.getHttpServer())
      .post('/payments')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        idempotencyKey: '',
        amountCents: -10,
        paymentMethod: 'INVALID',
      })
      .expect(400);
  });

  it('GET /payments/:id returns 200 when payment exists', async () => {
    repositoryMock.findById.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.PAID,
    });

    const response = await request(app.getHttpServer())
      .get(`/payments/${basePayment.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual(
      expect.objectContaining({
        id: basePayment.id,
        status: 'PAID',
      }),
    );
  });

  it('GET /payments/:id returns 404 when payment does not exist', async () => {
    repositoryMock.findById.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/payments/22222222-2222-4222-8222-222222222222')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404);
  });

  it('POST /payments/:id/cancel returns 422 when payment is in final state', async () => {
    repositoryMock.findById.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.PAID,
    });

    await request(app.getHttpServer())
      .post(`/payments/${basePayment.id}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(422);

    expect(gatewayMock.refundPayment).not.toHaveBeenCalled();
  });
});
