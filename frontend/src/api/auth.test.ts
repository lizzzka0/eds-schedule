import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  login,
  logout,
  fetchCurrentUser,
} from './auth';

import { ApiError } from './client';

import type {
  AuthenticatedUser,
  LoginCredentials,
} from '../types/auth';

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

const user: AuthenticatedUser = {
  id: 1,
  username: 'test-admin',
  fullName: 'Тестовый методист',
  role: 'ADMIN',
};

const credentials: LoginCredentials = {
  username: 'test-admin',
  password: 'Test-Password-2026!',
};

const fetchMock = vi.fn<typeof fetch>();

describe('API авторизации', () => {
  beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('FE-146: выполняет вход и передаёт credentials include', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(user), {
        status: 200,
      }),
    );

    await expect(
      login(credentials),
    ).resolves.toEqual(user);

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/api/auth/login`,
      {
        method: 'POST',
        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(credentials),
      },
    );
  });

  it('FE-147: обрабатывает неверные учётные данные', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 401,
      }),
    );

    await expect(
      login(credentials),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    });
  });

  it('FE-148: обрабатывает ограничение попыток входа', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 429,
      }),
    );

    await expect(
      login(credentials),
    ).rejects.toMatchObject({
      status: 429,
    });
  });

  it('FE-149: получает текущего пользователя и передаёт сигнал отмены', async () => {
    const controller =
      new AbortController();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(user), {
        status: 200,
      }),
    );

    await expect(
      fetchCurrentUser(controller.signal),
    ).resolves.toEqual(user);

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/api/auth/me`,
      {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
      },
    );
  });

  it('FE-150: возвращает null при отсутствии действующего сеанса', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 401,
      }),
    );

    await expect(
      fetchCurrentUser(),
    ).resolves.toBeNull();
  });

  it('FE-151: не скрывает внутренние ошибки сервера', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 500,
      }),
    );

    await expect(
      fetchCurrentUser(),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('FE-152: выполняет выход и обрабатывает ответ 204', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
      }),
    );

    await expect(
      logout(),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/api/auth/logout`,
      {
        method: 'POST',
        credentials: 'include',
      },
    );
  });

  it('FE-153: передаёт сетевую ошибку вызывающему компоненту', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    );

    await expect(
      fetchCurrentUser(),
    ).rejects.toThrow('Failed to fetch');
  });
});