import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  private readonly demoClientId: string;
  private readonly demoApiKey: string;
  private readonly expiresInSeconds: number;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.demoClientId =
      this.configService.get<string>('AUTH_DEMO_CLIENT_ID') ?? 'demo-client';
    this.demoApiKey =
      this.configService.get<string>('AUTH_DEMO_API_KEY') ?? 'demo-api-key';
    const configuredExpiry =
      this.configService.get<string>('JWT_EXPIRES_IN_SECONDS') ??
      this.configService.get<string>('JWT_EXPIRES_IN') ??
      '3600';
    const parsedExpiry = Number(configuredExpiry);
    this.expiresInSeconds =
      Number.isFinite(parsedExpiry) && parsedExpiry > 0 ? parsedExpiry : 3600;
  }

  createToken(clientId: string, apiKey: string) {
    if (clientId !== this.demoClientId || apiKey !== this.demoApiKey) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = this.jwtService.sign(
      { sub: clientId, clientId },
      { expiresIn: this.expiresInSeconds },
    );

    return {
      access_token: accessToken,
      token_type: 'Bearer' as const,
      expires_in: this.expiresInSeconds,
    };
  }
}
