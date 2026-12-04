import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, message, error, details } = this.getErrorResponse(exception);

    if (statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.url} ${statusCode}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(
        `${request.method} ${request.url} ${statusCode} - ${JSON.stringify(message)}`,
      );
    }

    response.status(statusCode).json({
      statusCode,
      message,
      error,
      ...details,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  private getErrorResponse(exception: unknown): {
    statusCode: number;
    message: string | string[];
    error: string;
    details?: Record<string, unknown>;
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        return {
          statusCode,
          message: exceptionResponse,
          error: exception.name,
        };
      }

      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const response = exceptionResponse as Record<string, unknown>;
        const message =
          (response.message as string | string[] | undefined) ??
          exception.message;
        const error =
          (response.error as string | undefined) ??
          HttpStatus[statusCode] ??
          exception.name;

        const details: Record<string, unknown> = {};
        if (response.status !== undefined) details.status = response.status;
        if (response.checks !== undefined) details.checks = response.checks;

        return {
          statusCode,
          message,
          error,
          ...(Object.keys(details).length > 0 ? { details } : {}),
        };
      }

      return {
        statusCode,
        message: exception.message,
        error: exception.name,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      error: 'Internal Server Error',
    };
  }
}
