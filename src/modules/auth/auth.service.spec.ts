import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: { sign: jest.Mock };

  beforeEach(() => {
    jwtService = {
      sign: jest.fn().mockReturnValue('signed-token'),
    };

    const configService = {
      get: jest.fn((key: string) => {
        const values: Record<string, string> = {
          AUTH_DEMO_CLIENT_ID: 'demo-client',
          AUTH_DEMO_API_KEY: 'demo-api-key',
          JWT_EXPIRES_IN_SECONDS: '3600',
        };
        return values[key];
      }),
    } as unknown as ConfigService;

    service = new AuthService(jwtService as unknown as JwtService, configService);
  });

  it('returns an access token for valid demo credentials', () => {
    const result = service.createToken('demo-client', 'demo-api-key');

    expect(jwtService.sign).toHaveBeenCalledWith(
      { sub: 'demo-client', clientId: 'demo-client' },
      { expiresIn: 3600 },
    );
    expect(result).toEqual({
      access_token: 'signed-token',
      token_type: 'Bearer',
      expires_in: 3600,
    });
  });

  it('throws UnauthorizedException for invalid credentials', () => {
    expect(() => service.createToken('wrong', 'credentials')).toThrow(
      UnauthorizedException,
    );
    expect(jwtService.sign).not.toHaveBeenCalled();
  });
});
