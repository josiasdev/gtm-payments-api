import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JuntosSeFazGatewayService } from './juntos-se-faz.gateway.service';

@Module({
  imports: [
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        baseURL: configService.getOrThrow<string>('JUNTOS_SE_FAZ_BASE_URL'),
        timeout: Number(
          configService.get<string>('JUNTOS_SE_FAZ_TIMEOUT_MS') ?? 10000,
        ),
        headers: {
          Authorization: `Bearer ${configService.getOrThrow<string>('JUNTOS_SE_FAZ_API_KEY')}`,
          'Content-Type': 'application/json',
        },
      }),
    }),
  ],
  providers: [JuntosSeFazGatewayService],
  exports: [JuntosSeFazGatewayService],
})
export class GatewayModule {}
