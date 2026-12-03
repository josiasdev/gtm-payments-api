import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  let appService: {
    getHello: jest.Mock;
    getHealth: jest.Mock;
  };

  beforeEach(async () => {
    appService = {
      getHello: jest.fn().mockReturnValue('Hello World!'),
      getHealth: jest.fn().mockResolvedValue({
        status: 'ok',
        checks: { database: 'up', gateway: 'up' },
        timestamp: '2026-12-03T13:00:00.000Z',
      }),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [{ provide: AppService, useValue: appService }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('should return health status', async () => {
      await expect(appController.getHealth()).resolves.toEqual(
        expect.objectContaining({
          status: 'ok',
          checks: { database: 'up', gateway: 'up' },
        }),
      );
      expect(appService.getHealth).toHaveBeenCalled();
    });
  });
});
