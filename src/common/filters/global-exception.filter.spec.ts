import { ArgumentsHost, ServiceUnavailableException } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';

describe('GlobalExceptionFilter', () => {
  function createHost() {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const getResponse = jest.fn().mockReturnValue({ status });
    const getRequest = jest.fn().mockReturnValue({ method: 'GET', url: '/health' });
    const host = {
      switchToHttp: () => ({ getResponse, getRequest }),
    } as unknown as ArgumentsHost;

    return { host, status, json };
  }

  it('includes structured health details when present', () => {
    const filter = new GlobalExceptionFilter();
    const { host, status, json } = createHost();

    filter.catch(
      new ServiceUnavailableException({
        status: 'degraded',
        checks: { database: 'up', gateway: 'down' },
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 503,
        error: 'SERVICE_UNAVAILABLE',
        status: 'degraded',
        checks: { database: 'up', gateway: 'down' },
        path: '/health',
      }),
    );
  });
});
