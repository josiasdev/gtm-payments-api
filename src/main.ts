import { ValidationPipe, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.enableCors();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('GTM Payments API')
    .setDescription(
      [
        'API REST para criacao, consulta e conciliacao de transacoes de pagamento integrada ao sandbox Juntos Se Faz.',
        '',
        'Autor: Francisco Josias da Silva Batista',
        'Projeto: desafio tecnico GTM Holding | gtm-payments-api',
        '',
        'Como testar no Swagger:',
        '1. Execute POST /auth/token com as credenciais de demonstracao para gerar o JWT.',
        '2. Clique em Authorize e informe o access_token retornado no esquema Bearer (JWT-auth).',
        '3. Execute os endpoints de pagamentos e consulte os retornos e codigos de erro.',
        '4. Para webhook, use POST /webhooks/juntos-se-faz com o header x-webhook-secret configurado no ambiente.',
        '',
        'Links:',
        'Portfólio: https://josias-batista-portfolio.vercel.app',
        'LinkedIn: https://www.linkedin.com/in/josias-batista/',
        'GitHub: https://github.com/josiasdev',
      ].join('\n'),
    )
    .setVersion('1.0.0')
    .setContact(
      'Francisco Josias da Silva Batista',
      'https://josias-batista-portfolio.vercel.app',
      '',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Insira o access_token obtido no endpoint POST /auth/token (sem prefixo Bearer).',
      },
      'JWT-auth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`API running on http://localhost:${port}`);
  logger.log(`Swagger UI available at http://localhost:${port}/docs`);
}

void bootstrap();
