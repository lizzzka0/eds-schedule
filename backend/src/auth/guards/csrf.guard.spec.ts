import { ForbiddenException } from '@nestjs/common';

import type { ExecutionContext } from '@nestjs/common';

import { CsrfGuard } from './csrf.guard';

describe('CsrfGuard', () => {
  let guard: CsrfGuard;

  const allowedOrigin =
    'http://localhost:5173';

  const originalEnvironment = process.env;

  function createContext(
    method: string,
    origin?: string | string[],
  ): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          method,
          headers: {
            origin,
          },
        }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    process.env = {
      ...originalEnvironment,
      NODE_ENV: 'test',
      FRONTEND_ORIGIN: allowedOrigin,
    };

    guard = new CsrfGuard();
  });

  afterEach(() => {
    process.env = originalEnvironment;
  });

  it('BE-151: разрешает безопасные HTTP-методы без Origin', () => {
    for (const method of [
      'GET',
      'HEAD',
      'OPTIONS',
    ]) {
      expect(
        guard.canActivate(
          createContext(method),
        ),
      ).toBe(true);
    }
  });

  it('BE-152: разрешает изменяющие запросы из доверенного источника', () => {
    for (const method of [
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
    ]) {
      expect(
        guard.canActivate(
          createContext(
            method,
            allowedOrigin,
          ),
        ),
      ).toBe(true);
    }
  });

  it('BE-153: запрещает изменяющие запросы без Origin', () => {
    expect(() =>
      guard.canActivate(
        createContext('POST'),
      ),
    ).toThrow(ForbiddenException);
  });

  it('BE-154: запрещает запросы с постороннего сайта', () => {
    expect(() =>
      guard.canActivate(
        createContext(
          'DELETE',
          'https://untrusted.example.com',
        ),
      ),
    ).toThrow(ForbiddenException);
  });

  it('BE-155: отклоняет пустой, неопределённый и неоднозначный Origin', () => {
    const invalidOrigins = [
      '',
      'null',
      [allowedOrigin, allowedOrigin],
    ];

    for (const origin of invalidOrigins) {
      expect(() =>
        guard.canActivate(
          createContext('POST', origin),
        ),
      ).toThrow(ForbiddenException);
    }
  });

  it('BE-156: требует точного совпадения адреса источника', () => {
    const invalidOrigins = [
      'http://localhost:5174',
      'https://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:5173/',
    ];

    for (const origin of invalidOrigins) {
      expect(() =>
        guard.canActivate(
          createContext('PATCH', origin),
        ),
      ).toThrow(ForbiddenException);
    }
  });
});
