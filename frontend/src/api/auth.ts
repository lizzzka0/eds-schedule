import {
  ApiError,
  apiAuthenticatedRequest,
} from './client';

import type {
  AuthenticatedUser,
  LoginCredentials,
} from '../types/auth';

// ==========================================
// Вход в систему
// ==========================================

export async function login(
  credentials: LoginCredentials,
): Promise<AuthenticatedUser> {
  const response =
    await apiAuthenticatedRequest(
      '/api/auth/login',
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          username: credentials.username,
          password: credentials.password,
        }),
      },
    );

  return (
    await response.json()
  ) as AuthenticatedUser;
}

// ==========================================
// Получение текущего пользователя
// ==========================================

export async function fetchCurrentUser(
  signal?: AbortSignal,
): Promise<AuthenticatedUser | null> {
  try {
    const response =
      await apiAuthenticatedRequest(
        '/api/auth/me',
        {
          method: 'GET',
          signal,
        },
      );

    return (
      await response.json()
    ) as AuthenticatedUser;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401
    ) {
      return null;
    }

    throw error;
  }
}

// ==========================================
// Выход из системы
// ==========================================

export async function logout(): Promise<void> {
  await apiAuthenticatedRequest(
    '/api/auth/logout',
    {
      method: 'POST',
    },
  );
}
