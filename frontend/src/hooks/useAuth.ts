import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  login as loginRequest,
  logout as logoutRequest,
  fetchCurrentUser,
} from '../api/auth';

import { ApiError } from '../api/client';

import type {
  AuthenticatedUser,
  LoginCredentials,
} from '../types/auth';

// ==========================================
// Состояния авторизации
// ==========================================

export type AuthState =
  | { status: 'checking' }
  | { status: 'anonymous' }
  | {
      status: 'authenticated';
      user: AuthenticatedUser;
    }
  | {
      status: 'error';
      message: string;
    };

export type AuthAction =
  | 'login'
  | 'logout'
  | null;

// ==========================================
// Обработка ошибок
// ==========================================

function getLoginErrorMessage(
  error: unknown,
): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return 'Проверьте введённые данные.';

      case 401:
        return 'Неверный логин или пароль.';

      case 403:
        return 'Запрос отклонён сервером.';

      case 429:
        return 'Слишком много попыток входа. Попробуйте позднее.';
    }
  }

  return 'Не удалось выполнить вход. Проверьте подключение к серверу.';
}

// ==========================================
// Хук управления авторизацией
// ==========================================

export function useAuth() {
  const [state, setState] =
    useState<AuthState>({
      status: 'checking',
    });

  const [action, setAction] =
    useState<AuthAction>(null);

  const [actionError, setActionError] =
    useState<string | null>(null);

  const [checkVersion, setCheckVersion] =
    useState(0);

  const mountedRef = useRef(false);

  const busyRef = useRef(false);

  // ==========================================
  // Проверка существующего сеанса
  // ==========================================

  useEffect(() => {
    mountedRef.current = true;

    const controller =
      new AbortController();

    async function checkSession() {
      try {
        const user = await fetchCurrentUser(
          controller.signal,
        );

        if (controller.signal.aborted) {
          return;
        }

        if (user) {
          setState({
            status: 'authenticated',
            user,
          });
        } else {
          setState({
            status: 'anonymous',
          });
        }
      } catch {
        if (controller.signal.aborted) {
          return;
        }

        setState({
          status: 'error',
          message:
            'Не удалось проверить сеанс авторизации.',
        });
      }
    }

    void checkSession();

    return () => {
      mountedRef.current = false;

      controller.abort();
    };
  }, [checkVersion]);

  // ==========================================
  // Повторная проверка сеанса
  // ==========================================

  function retrySessionCheck(): void {
    if (
      busyRef.current ||
      state.status === 'checking'
    ) {
      return;
    }

    setActionError(null);

    setState({
      status: 'checking',
    });

    setCheckVersion(
      (previous) => previous + 1,
    );
  }

  // ==========================================
  // Вход в систему
  // ==========================================

  async function signIn(
    credentials: LoginCredentials,
  ): Promise<void> {
    if (
      busyRef.current ||
      state.status !== 'anonymous'
    ) {
      return;
    }

    busyRef.current = true;

    setAction('login');
    setActionError(null);

    try {
      await loginRequest(credentials);

      // Проверяем, что браузер принял cookie
      // и сервер распознаёт созданный сеанс.

      const user = await fetchCurrentUser();

      if (!mountedRef.current) {
        return;
      }

      if (!user) {
        setActionError(
          'Не удалось сохранить сеанс. Проверьте настройки cookie браузера.',
        );

        return;
      }

      setState({
        status: 'authenticated',
        user,
      });
    } catch (error) {
      if (mountedRef.current) {
        setActionError(
          getLoginErrorMessage(error),
        );
      }
    } finally {
      busyRef.current = false;

      if (mountedRef.current) {
        setAction(null);
      }
    }
  }

  // ==========================================
  // Выход из системы
  // ==========================================

  async function signOut(): Promise<void> {
    if (
      busyRef.current ||
      state.status !== 'authenticated'
    ) {
      return;
    }

    busyRef.current = true;

    setAction('logout');
    setActionError(null);

    try {
      await logoutRequest();

      if (mountedRef.current) {
        setState({
          status: 'anonymous',
        });
      }
    } catch {
      if (mountedRef.current) {
        setActionError(
          'Не удалось завершить сеанс. Попробуйте ещё раз.',
        );
      }
    } finally {
      busyRef.current = false;

      if (mountedRef.current) {
        setAction(null);
      }
    }
  }

  // ==========================================
  // Очистка сообщений об ошибках
  // ==========================================

  function clearActionError(): void {
    setActionError(null);
  }

  return {
    state,
    action,
    actionError,

    isBusy: action !== null,

    signIn,
    signOut,
    retrySessionCheck,
    clearActionError,
  };
}
