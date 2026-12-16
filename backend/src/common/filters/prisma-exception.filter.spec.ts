import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

describe('PrismaExceptionFilter', () => {
  const filter = new PrismaExceptionFilter();

  const makeHost = () => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
      }),
    } as unknown as ArgumentsHost;
    return { host, status, json };
  };

  it('maps P2002 to 409 Conflict, P2003 to 400 BadRequest, P2025 to 404 NotFound', () => {
    const cases: Array<[string, number]> = [
      ['P2002', HttpStatus.CONFLICT],
      ['P2003', HttpStatus.BAD_REQUEST],
      ['P2025', HttpStatus.NOT_FOUND],
    ];

    for (const [code, expectedStatus] of cases) {
      const { host, status, json } = makeHost();
      const err = new Prisma.PrismaClientKnownRequestError('msg', {
        code,
        clientVersion: '6.0.0',
      });
      filter.catch(err, host);
      expect(status).toHaveBeenCalledWith(expectedStatus);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: expectedStatus, code }),
      );
    }
  });
});
