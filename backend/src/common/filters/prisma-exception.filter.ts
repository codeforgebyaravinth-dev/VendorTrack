import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    let status = HttpStatus.BAD_REQUEST;
    let message = 'Database request error';

    switch (exception.code) {
      case 'P2002':
        status = HttpStatus.CONFLICT;
        message = 'A record with this unique value already exists';
        break;
      case 'P2003':
        status = HttpStatus.BAD_REQUEST;
        message = 'Referenced vendor, item, or user record was not found';
        break;
      case 'P2025':
        status = HttpStatus.NOT_FOUND;
        message = 'Requested record was not found';
        break;
      default:
        this.logger.warn(`Prisma error ${exception.code}: ${exception.message}`);
        status = HttpStatus.BAD_REQUEST;
        message = `Database constraint error (${exception.code})`;
        break;
    }

    res.status(status).json({
      statusCode: status,
      message,
      code: exception.code,
    });
  }
}
