import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react';

import {
  login,
  logout,
  fetchCurrentUser,
} from '../api/auth';

import { ApiError } from '../api/client';

import { useAuth } from './useAuth';

import type {
  AuthenticatedUser,
  LoginCredentials,
} from '../types/auth';

vi.mock('../api/auth', () => ({
  login: vi.fn(),
  logout: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const loginMock = vi.mocked(login);

const logoutMock = vi.mocked(logout);

const fetchCurrentUserMock =
  vi.mocked(fetchCurrentUser);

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

describe('useAuth', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    fetchCurrentUserMock
      .mockResolvedValue(null);

    loginMock.mockResolvedValue(user);

    logoutMock.mockResolvedValue(undefined);
  });

  it('FE-154: восстанавливает существующий сеанс', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(user);

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'authenticated',
        user,
      });
    });

    expect(result.current.isBusy)
      .toBe(false);
  });

  it('FE-155: устанавливает состояние anonymous при отсутствии сеанса', async () => {
    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'anonymous',
      });
    });
  });

  it('FE-156: обрабатывает ошибку проверки сеанса и повторную попытку', async () => {
    fetchCurrentUserMock
      .mockRejectedValueOnce(
        new Error('Сервер недоступен'),
      )
      .mockResolvedValueOnce(user);

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('error');
    });

    act(() => {
      result.current.retrySessionCheck();
    });

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'authenticated',
        user,
      });
    });
  });

  it('FE-157: выполняет вход и подтверждает действительность cookie', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(user);

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('anonymous');
    });

    await act(async () => {
      await result.current.signIn(
        credentials,
      );
    });

    expect(loginMock)
      .toHaveBeenCalledWith(credentials);

    expect(fetchCurrentUserMock)
      .toHaveBeenCalledTimes(2);

    expect(result.current.state).toEqual({
      status: 'authenticated',
      user,
    });

    expect(result.current.isBusy)
      .toBe(false);

    expect(result.current.actionError)
      .toBeNull();
  });

  it('FE-158: отображает сообщение при неправильном пароле', async () => {
    loginMock.mockRejectedValueOnce(
      new ApiError(
        401,
        'Unauthorized',
      ),
    );

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('anonymous');
    });

    await act(async () => {
      await result.current.signIn(
        credentials,
      );
    });

    expect(result.current.actionError)
      .toBe('Неверный логин или пароль.');

    expect(result.current.state.status)
      .toBe('anonymous');

    expect(result.current.isBusy)
      .toBe(false);

    act(() => {
      result.current.clearActionError();
    });

    expect(result.current.actionError)
      .toBeNull();
  });

  it('FE-159: не открывает кабинет при отсутствии принятой cookie', async () => {
    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('anonymous');
    });

    await act(async () => {
      await result.current.signIn(
        credentials,
      );
    });

    expect(result.current.state.status)
      .toBe('anonymous');

    expect(result.current.actionError)
      .toBe(
        'Не удалось сохранить сеанс. Проверьте настройки cookie браузера.',
      );
  });

  it('FE-160: завершает сеанс при выходе', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(user);

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('authenticated');
    });

    await act(async () => {
      await result.current.signOut();
    });

    expect(logoutMock)
      .toHaveBeenCalledTimes(1);

    expect(result.current.state).toEqual({
      status: 'anonymous',
    });

    expect(result.current.isBusy)
      .toBe(false);
  });

  it('FE-161: сохраняет авторизацию при ошибке выхода', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(user);

    logoutMock.mockRejectedValueOnce(
      new Error('Сервер недоступен'),
    );

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('authenticated');
    });

    await act(async () => {
      await result.current.signOut();
    });

    expect(result.current.state).toEqual({
      status: 'authenticated',
      user,
    });

    expect(result.current.actionError)
      .toBe(
        'Не удалось завершить сеанс. Попробуйте ещё раз.',
      );

    expect(result.current.isBusy)
      .toBe(false);
  });

  it('FE-162: блокирует повторную операцию входа', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(user);

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('anonymous');
    });

    await act(async () => {
      await Promise.all([
        result.current.signIn(credentials),
        result.current.signIn(credentials),
      ]);
    });

    expect(loginMock)
      .toHaveBeenCalledTimes(1);

    expect(result.current.state.status)
      .toBe('authenticated');
  });

  it('FE-163: отображает сообщение об ограничении попыток входа', async () => {
    loginMock.mockRejectedValueOnce(
      new ApiError(
        429,
        'Too Many Requests',
      ),
    );

    const { result } = renderHook(
      () => useAuth(),
    );

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('anonymous');
    });

    await act(async () => {
      await result.current.signIn(
        credentials,
      );
    });

    expect(result.current.actionError)
      .toBe(
        'Слишком много попыток входа. Попробуйте позднее.',
      );

    expect(result.current.state.status)
      .toBe('anonymous');
  });
});