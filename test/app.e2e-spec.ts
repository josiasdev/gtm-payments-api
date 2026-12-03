import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

@Controller('protected')
class ProtectedTestController {
  @Get()
  getProtected() {
    return { ok: true };
  }
}

describe('App (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProtectedTestController],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: jest.fn(),
        $disconnect: jest.fn(),
        $queryRaw: jest.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/ (GET) remains public', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/protected (GET) returns 401 without token', () => {
    return request(app.getHttpServer()).get('/protected').expect(401);
  });

  it('/auth/token (POST) issues a token and allows access to protected route', async () => {
    const tokenResponse = await request(app.getHttpServer())
      .post('/auth/token')
      .send({ clientId: 'demo-client', apiKey: 'demo-api-key' })
      .expect(200);

    expect(tokenResponse.body).toEqual(
      expect.objectContaining({
        access_token: expect.any(String),
        token_type: 'Bearer',
        expires_in: 3600,
      }),
    );

    await request(app.getHttpServer())
      .get('/protected')
      .set('Authorization', `Bearer ${tokenResponse.body.access_token}`)
      .expect(200)
      .expect({ ok: true });
  });
});

