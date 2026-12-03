import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

describe('WebhooksController', () => {
  let controller: WebhooksController;
  let service: { processJuntosSeFazWebhook: jest.Mock };

  const dto = {
    eventId: 'evt_1',
    externalId: 'ext_1',
    eventType: 'payment.updated',
    status: 'approved',
  };

  beforeEach(async () => {
    service = { processJuntosSeFazWebhook: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [WebhooksController],
      providers: [
        { provide: WebhooksService, useValue: service },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: jest.fn().mockReturnValue('test-webhook-secret'),
          },
        },
      ],
    }).compile();

    controller = module.get(WebhooksController);
  });

  it('rejects webhook when secret is missing', async () => {
    await expect(
      controller.handleJuntosSeFazWebhook(undefined, dto),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(service.processJuntosSeFazWebhook).not.toHaveBeenCalled();
  });

  it('rejects webhook when secret is invalid', async () => {
    await expect(
      controller.handleJuntosSeFazWebhook('wrong-secret', dto),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(service.processJuntosSeFazWebhook).not.toHaveBeenCalled();
  });

  it('delegates to service when secret is valid', async () => {
    service.processJuntosSeFazWebhook.mockResolvedValue({ received: true });

    const result = await controller.handleJuntosSeFazWebhook(
      'test-webhook-secret',
      dto,
    );

    expect(service.processJuntosSeFazWebhook).toHaveBeenCalledWith(dto);
    expect(result).toEqual({ received: true });
  });
});
