import {
  BadRequestException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';

import type {
  Request,
  Response,
} from 'express';

import { AuthController } from './auth.controller';

import type {
  AuthService,
  LoginResult,
} from './auth.service';

import {
  AuthenticatedUser,
} from './entities/authenticated-user';

import type {
  AuthenticatedRequest,
} from './guards/auth.guard';

import {
  LoginRateLimiterService,
} from './login-rate-limiter.service';

import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
} from './session-cookie';

describe('AuthController', () => {
  let controller: AuthController;

  const token = 'a'.repeat(64);

  const user = new AuthenticatedUser(
    1,
    'methodist',
    'Тестовый методист',
    'ADMIN',
  );

  const credentials = {
    username: 'methodist',
    password: 'Test-Password-2026!',
  };

  const expiresAt = new Date(
    '2026-12-03T18:00:00Z',
  );

  const loginResult: LoginResult = {
    user,
    token,
    expiresAt,
  };

  const login = jest.fn<
    Promise<LoginResult>,
    [string, string]
  >();

  const logout = jest.fn<
    Promise<void>,
    [string]
  >();

  const cookie = jest.fn();
  const clearCookie = jest.fn();

  const response = {
    cookie,
    clearCookie,
  } as unknown as Response;

  function createRequest(
    sessionToken?: string,
  ): Request {
    return {
      ip: '192.0.2.1',

      socket: {
        remoteAddress: '192.0.2.1',
      },

      headers: {
        cookie: sessionToken
          ? `eds_session=${sessionToken}`
          : undefined,
      },
    } as unknown as Request;
  }

  beforeEach(() => {
    jest.resetAllMocks();

    jest.useFakeTimers();

    jest.setSystemTime(
      new Date('2026-12-03T10:00:00Z'),
    );

    login.mockResolvedValue(loginResult);

    logout.mockResolvedValue(undefined);

    const authService = {
      login,
      logout,
    } as unknown as AuthService;

    controller = new AuthController(
      authService,
      new LoginRateLimiterService(),
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('BE-165: выполняет вход и устанавливает HttpOnly cookie', async () => {
    const result = await controller.login(
      credentials,
      createRequest(),
      response,
    );

    expect(login).toHaveBeenCalledWith(
      credentials.username,
      credentials.password,
    );

    expect(cookie).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      token,
      {
        ...getSessionCookieOptions(),
        expires: expiresAt,
      },
    );

    expect(result).toEqual(user);

    expect(result).not.toHaveProperty(
      'token',
    );

    expect(result).not.toHaveProperty(
      'password',
    );

    expect(result).not.toHaveProperty(
      'passwordHash',
    );
  });

  it('BE-166: отклоняет некорректные данные входа', async () => {
    await expect(
      controller.login(
        {
          username: 'methodist',
        },
        createRequest(),
        response,
      ),
    ).rejects.toThrow(
      BadRequestException,
    );

    expect(login).not.toHaveBeenCalled();
    expect(cookie).not.toHaveBeenCalled();
  });

  it('BE-167: не устанавливает cookie при неправильном пароле', async () => {
    login.mockRejectedValueOnce(
      new UnauthorizedException(
        'Неверный логин или пароль',
      ),
    );

    await expect(
      controller.login(
        credentials,
        createRequest(),
        response,
      ),
    ).rejects.toThrow(
      UnauthorizedException,
    );

    expect(cookie).not.toHaveBeenCalled();
  });

  it('BE-168: применяет ограничение попыток входа', async () => {
    for (let i = 0; i < 5; i += 1) {
      await controller.login(
        credentials,
        createRequest(),
        response,
      );
    }

    await expect(
      controller.login(
        credentials,
        createRequest(),
        response,
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    expect(login).toHaveBeenCalledTimes(5);
    expect(cookie).toHaveBeenCalledTimes(5);
  });

  it('BE-169: возвращает текущего авторизованного пользователя', () => {
    const request = {
      authUser: user,
    } as AuthenticatedRequest;

    const result = controller.me(request);

    expect(result).toEqual(user);

    expect(result).not.toHaveProperty(
      'passwordHash',
    );

    expect(result).not.toHaveProperty(
      'token',
    );
  });

  it('BE-170: завершает сеанс и удаляет cookie', async () => {
    await controller.logout(
      createRequest(token),
      response,
    );

    expect(logout).toHaveBeenCalledWith(
      token,
    );

    expect(clearCookie).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      getSessionCookieOptions(),
    );
  });

  it('BE-171: не подтверждает выход при ошибке отзыва сеанса', async () => {
    logout.mockRejectedValueOnce(
      new Error(
        'Ошибка подключения к PostgreSQL',
      ),
    );

    await expect(
      controller.logout(
        createRequest(token),
        response,
      ),
    ).rejects.toThrow(
      'Ошибка подключения к PostgreSQL',
    );

    expect(clearCookie)
      .not.toHaveBeenCalled();
  });
});
