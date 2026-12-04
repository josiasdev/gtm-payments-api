import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

export interface CreatePaymentPayload {
  amount: number | string;
  currency: string;
  reference: string;
  method: string;
  status?: string;
}

export interface CreatePaymentResponse {
  id: string;
  status: string;
  pix_code?: string;
  created_at: string;
}

export interface PaymentResponse {
  id: string;
  status: string;
  pix_code?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface RefundPaymentPayload {
  amount: number | string;
  currency: string;
  reference: string;
  method: string;
}

export interface RefundPaymentResponse {
  [key: string]: unknown;
}

export interface BalanceResponse {
  [key: string]: unknown;
}

export interface HealthResponse {
  [key: string]: unknown;
}

@Injectable()
export class JuntosSeFazGatewayService {
  private readonly mockEnabled: boolean;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.mockEnabled =
      this.configService.get<string>('JUNTOS_SE_FAZ_MOCK_ENABLED') === 'true';
  }

  async createPayment(
    payload: CreatePaymentPayload,
  ): Promise<CreatePaymentResponse> {
    if (this.mockEnabled) {
      return {
        id: `mock_pay_${randomUUID()}`,
        status: payload.status ?? 'pending',
        ...(payload.method.toLowerCase() === 'pix'
          ? { pix_code: `000201010212MOCKPIX-${payload.reference}` }
          : {}),
        created_at: new Date().toISOString(),
      };
    }

    return this.request<CreatePaymentResponse>('POST', '/payments', { data: payload });
  }

  async getPaymentById(
    externalId: string,
    reference?: string,
  ): Promise<PaymentResponse> {
    if (this.mockEnabled) {
      return {
        id: externalId,
        status: 'pending',
        ...(reference ? { reference } : {}),
        created_at: new Date().toISOString(),
      };
    }

    return this.request<PaymentResponse>(
      'GET',
      `/payments/${encodeURIComponent(externalId)}`,
      reference !== undefined ? { params: { reference } } : undefined,
    );
  }

  async refundPayment(
    payload: RefundPaymentPayload,
  ): Promise<RefundPaymentResponse> {
    if (this.mockEnabled) {
      return { status: 'refunded', reference: payload.reference };
    }

    return this.request<RefundPaymentResponse>('POST', '/refunds', { data: payload });
  }

  async getBalance(): Promise<BalanceResponse> {
    if (this.mockEnabled) {
      return { available: 100000, currency: 'BRL', mock: true };
    }

    return this.request<BalanceResponse>('GET', '/balance');
  }

  async checkHealth(): Promise<HealthResponse> {
    if (this.mockEnabled) {
      return { status: 'ok', mock: true };
    }

    return this.request<HealthResponse>('GET', '/health');
  }

  private async request<T>(
    method: 'GET' | 'POST',
    url: string,
    options?: { data?: unknown; params?: Record<string, unknown> },
  ): Promise<T> {
    try {
      const response = await firstValueFrom(
        this.httpService.request<T>({
          method,
          url,
          data: options?.data,
          params: options?.params,
        }),
      );
      return response.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  private mapError(error: unknown): HttpException {
    if (isAxiosError(error)) {
      const status = error.response?.status;

      if (status === 401) {
        return new BadGatewayException('Juntos Se Faz: invalid token');
      }

      if (status === 503) {
        return new ServiceUnavailableException(
          'Juntos Se Faz: sandbox unavailable',
        );
      }

      if (status === 429) {
        return new HttpException(
          'Juntos Se Faz: rate limit exceeded',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      if (
        status === 400 ||
        status === 404 ||
        status === 413 ||
        status === 500
      ) {
        return new BadGatewayException(
          `Juntos Se Faz: request error (status ${status})`,
        );
      }

      if (status !== undefined) {
        return new BadGatewayException(
          `Juntos Se Faz: unexpected upstream error (status ${status})`,
        );
      }

      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return new BadGatewayException('Juntos Se Faz: request timeout');
      }

      return new BadGatewayException('Juntos Se Faz: network error');
    }

    return new BadGatewayException('Juntos Se Faz: unexpected error');
  }
}
