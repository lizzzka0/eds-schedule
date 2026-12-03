import { UnauthorizedException } from '@nestjs/common';

import type { ExecutionContext } from '@nestjs/common';

import { AuthGuard } from './auth.guard';

import type { AuthService } from '../auth.service';

import { AuthenticatedUser } from '../entities/authenticated-user';

describe('AuthGuard', () => {
  let guard: AuthGuard;

  const token = 'a'.repeat(64);

  const user = new AuthenticatedUser(
    1,
    'methodist',
    'Тестовый методист',
    'ADMIN',
  );

  const authenticate = jest.fn<
    Promise<AuthenticatedUser>,
    [string]
  >();

  function createContext(cookie?: string) {
    const request = {
      headers: {
        cookie,
      },
      authUser: undefined as
        | AuthenticatedUser
        | undefined,
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    return {
      request,
      context,
    };
  }

  beforeEach(() => {
    jest.resetAllMocks();

    authenticate.mockResolvedValue(user);

    guard = new AuthGuard({
      authenticate,
    } as unknown as AuthService);
  });

  it('BE-147: разрешает запрос с действующим сеансом', async () => {
    const { request, context } =
      createContext(`eds_session=${token}`);

    await expect(
      guard.canActivate(context),
    ).resolves.toBe(true);

    expect(authenticate).toHaveBeenCalledWith(
      token,
    );

    expect(request.authUser).toEqual(user);
  });

  it('BE-148: запрещает запрос без cookie', async () => {
    authenticate.mockRejectedValueOnce(
      new UnauthorizedException(
        'Требуется авторизация',
      ),
    );

    const { request, context } =
      createContext();

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(
      UnauthorizedException,
    );

    expect(authenticate).toHaveBeenCalledWith(
      '',
    );

    expect(request.authUser).toBeUndefined();
  });

  it('BE-149: не передаёт некорректный токен в AuthService', async () => {
    authenticate.mockRejectedValueOnce(
      new UnauthorizedException(),
    );

    const { context } = createContext(
      'eds_session=invalid-token',
    );

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(
      UnauthorizedException,
    );

    expect(authenticate).toHaveBeenCalledWith(
      '',
    );
  });

  it('BE-150: запрещает запрос с недействительным сеансом', async () => {
    authenticate.mockRejectedValueOnce(
      new UnauthorizedException(
        'Сеанс авторизации недействителен',
      ),
    );

    const { request, context } =
      createContext(`eds_session=${token}`);

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(
      'Сеанс авторизации недействителен',
    );

    expect(request.authUser).toBeUndefined();
  });
});
