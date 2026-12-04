import { BadGatewayException, HttpException, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { AxiosError, AxiosHeaders, AxiosResponse } from 'axios';
import { of, throwError } from 'rxjs';
import { JuntosSeFazGatewayService } from './juntos-se-faz.gateway.service';

describe('JuntosSeFazGatewayService', () => {
  let service: JuntosSeFazGatewayService;
  let httpService: { request: jest.Mock };

  const axiosResponse = <T>(data: T): AxiosResponse<T> => ({
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

  const axiosError = (status?: number, code?: string): AxiosError => {
    const error = new AxiosError(
      'request failed',
      code,
      { headers: new AxiosHeaders() },
      undefined,
      status !== undefined
        ? {
            data: {},
            status,
            statusText: 'ERR',
            headers: {},
            config: { headers: new AxiosHeaders() },
          }
        : undefined,
    );
    return error;
  };

  beforeEach(async () => {
    httpService = { request: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JuntosSeFazGatewayService,
        { provide: HttpService, useValue: httpService },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue(undefined) },
        },
      ],
    }).compile();

    service = module.get(JuntosSeFazGatewayService);
  });

  it('createPayment posts payload and returns payment data with pix_code', async () => {
    const payload = {
      amount: 150.5,
      currency: 'BRL',
      reference: 'order-1',
      method: 'pix',
      status: 'pending',
    };
    const response = {
      id: 'pay_123',
      status: 'pending',
      pix_code: '000201...',
      created_at: '2026-01-01T00:00:00Z',
    };
    httpService.request.mockReturnValue(of(axiosResponse(response)));

    await expect(service.createPayment(payload)).resolves.toEqual(response);
    expect(httpService.request).toHaveBeenCalledWith({
      method: 'POST',
      url: '/payments',
      data: payload,
      params: undefined,
    });
  });

  it('getPaymentById gets payment by id with optional reference', async () => {
    const response = { id: 'pay_123', status: 'paid' };
    httpService.request.mockReturnValue(of(axiosResponse(response)));

    await expect(service.getPaymentById('pay_123', 'order-1')).resolves.toEqual(
      response,
    );
    expect(httpService.request).toHaveBeenCalledWith({
      method: 'GET',
      url: '/payments/pay_123',
      data: undefined,
      params: { reference: 'order-1' },
    });
  });

  it('refundPayment posts refund payload', async () => {
    const payload = {
      amount: 50,
      currency: 'BRL',
      reference: 'order-1',
      method: 'pix',
    };
    const response = { id: 'ref_123', status: 'refunded' };
    httpService.request.mockReturnValue(of(axiosResponse(response)));

    await expect(service.refundPayment(payload)).resolves.toEqual(response);
    expect(httpService.request).toHaveBeenCalledWith({
      method: 'POST',
      url: '/refunds',
      data: payload,
      params: undefined,
    });
  });

  it('getBalance gets balance', async () => {
    const response = { available: 1000, currency: 'BRL' };
    httpService.request.mockReturnValue(of(axiosResponse(response)));

    await expect(service.getBalance()).resolves.toEqual(response);
    expect(httpService.request).toHaveBeenCalledWith({
      method: 'GET',
      url: '/balance',
      data: undefined,
      params: undefined,
    });
  });

  it('checkHealth gets health', async () => {
    const response = { status: 'ok' };
    httpService.request.mockReturnValue(of(axiosResponse(response)));

    await expect(service.checkHealth()).resolves.toEqual(response);
    expect(httpService.request).toHaveBeenCalledWith({
      method: 'GET',
      url: '/health',
      data: undefined,
      params: undefined,
    });
  });

  it('maps 401 invalid_token to BadGatewayException', async () => {
    httpService.request.mockReturnValue(throwError(() => axiosError(401)));

    await expect(service.getBalance()).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    await expect(service.getBalance()).rejects.toMatchObject({
      status: 502,
      response: { message: 'Juntos Se Faz: invalid token' },
    });
  });

  it('maps 503 sandbox_unavailable to ServiceUnavailableException', async () => {
    httpService.request.mockReturnValue(throwError(() => axiosError(503)));

    await expect(service.checkHealth()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(service.checkHealth()).rejects.toMatchObject({
      status: 503,
      response: { message: 'Juntos Se Faz: sandbox unavailable' },
    });
  });

  it('maps 429 rate limit to HttpException 429', async () => {
    httpService.request.mockReturnValue(throwError(() => axiosError(429)));

    const error = await service.getBalance().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect((error as HttpException).getResponse()).toBe(
      'Juntos Se Faz: rate limit exceeded',
    );
  });

  it('maps 400 request_error to BadGatewayException', async () => {
    httpService.request.mockReturnValue(throwError(() => axiosError(400)));

    await expect(service.createPayment({
      amount: 1,
      currency: 'BRL',
      reference: 'r',
      method: 'pix',
    })).rejects.toMatchObject({
      status: 502,
      response: { message: 'Juntos Se Faz: request error (status 400)' },
    });
  });

  it('maps timeout to BadGatewayException', async () => {
    httpService.request.mockReturnValue(
      throwError(() => axiosError(undefined, 'ECONNABORTED')),
    );

    await expect(service.getBalance()).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    await expect(service.getBalance()).rejects.toMatchObject({
      status: 502,
      response: { message: 'Juntos Se Faz: request timeout' },
    });
  });

  it('returns local mock responses when mock mode is enabled', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JuntosSeFazGatewayService,
        { provide: HttpService, useValue: httpService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'JUNTOS_SE_FAZ_MOCK_ENABLED' ? 'true' : undefined,
            ),
          },
        },
      ],
    }).compile();

    const mockService = module.get(JuntosSeFazGatewayService);

    const created = await mockService.createPayment({
      amount: 1.5,
      currency: 'BRL',
      reference: 'ORDER-1',
      method: 'pix',
      status: 'pending',
    });

    expect(created.id).toMatch(/^mock_pay_/);
    expect(created.status).toBe('pending');
    expect(created.pix_code).toContain('ORDER-1');
    expect(httpService.request).not.toHaveBeenCalled();

    await expect(mockService.getBalance()).resolves.toEqual({
      available: 100000,
      currency: 'BRL',
      mock: true,
    });
    await expect(mockService.checkHealth()).resolves.toEqual({
      status: 'ok',
      mock: true,
    });
  });
});
