import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

function makeHost(): {
  host: ArgumentsHost;
  statusMock: jest.Mock;
  jsonMock: jest.Mock;
} {
  const jsonMock = jest.fn();
  const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({
        status: statusMock,
      }),
    }),
  } as unknown as ArgumentsHost;

  return { host, statusMock, jsonMock };
}

function makePrismaError(
  code: string,
  meta?: Record<string, unknown>,
): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(`Prisma error ${code}`, {
    code,
    clientVersion: '7.8.0',
    meta,
  });
}

describe('PrismaExceptionFilter', () => {
  let filter: PrismaExceptionFilter;

  beforeEach(() => {
    filter = new PrismaExceptionFilter();
  });

  it('maps P2002 unique constraint error to 409 Conflict with target fields', () => {
    const { host, statusMock, jsonMock } = makeHost();

    filter.catch(
      makePrismaError('P2002', { target: ['vendorId', 'code'] }),
      host,
    );

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.CONFLICT,
      error: 'Conflict',
      message: 'Duplicate value for vendorId, code',
    });
  });

  it('maps P2025 record not found error to 404 Not Found', () => {
    const { host, statusMock, jsonMock } = makeHost();

    filter.catch(makePrismaError('P2025'), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.NOT_FOUND,
      error: 'Not Found',
      message: 'Requested record was not found',
    });
  });

  it('maps P2003 foreign key violation to 400 Bad Request', () => {
    const { host, statusMock, jsonMock } = makeHost();

    filter.catch(makePrismaError('P2003'), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      error: 'Bad Request',
      message: 'Operation violates a foreign key constraint',
    });
  });

  it('maps P2034 transaction write conflict to 409 Conflict', () => {
    const { host, statusMock, jsonMock } = makeHost();

    filter.catch(makePrismaError('P2034'), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.CONFLICT,
      error: 'Conflict',
      message: 'Transaction conflict, please retry',
    });
  });

  it.each(['40P01', '40001'])(
    'maps P2010 raw query deadlock/serialization error (%s) to 409 Conflict',
    (pgCode) => {
      const { host, statusMock, jsonMock } = makeHost();

      filter.catch(makePrismaError('P2010', { code: pgCode }), host);

      expect(statusMock).toHaveBeenCalledWith(HttpStatus.CONFLICT);
      expect(jsonMock).toHaveBeenCalledWith({
        statusCode: HttpStatus.CONFLICT,
        error: 'Conflict',
        message: 'Transaction conflict, please retry',
      });
    },
  );

  it('maps P2010 check constraint violation (23514) to 400 Bad Request', () => {
    const { host, statusMock, jsonMock } = makeHost();

    filter.catch(makePrismaError('P2010', { code: '23514' }), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      error: 'Bad Request',
      message: 'Operation violates a database integrity constraint',
    });
  });

  it('maps P2010 with unknown pg code and unrecognized Prisma codes to 500 Internal Server Error', () => {
    const first = makeHost();
    filter.catch(makePrismaError('P2010', { code: '99999' }), first.host);
    expect(first.statusMock).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );

    const second = makeHost();
    filter.catch(makePrismaError('P2099'), second.host);
    expect(second.statusMock).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  });
});
