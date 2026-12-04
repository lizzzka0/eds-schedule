const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

export class ApiError extends Error {
  public readonly status: number;

  constructor(
    status: number,
    message: string,
  ) {
    super(message);

    this.name = 'ApiError';
    this.status = status;
  }
}

async function getResponse(
  endpoint: string,
  signal?: AbortSignal,
): Promise<Response> {
  const response = await fetch(
    `${API_URL}${endpoint}`,
    { signal },
  );

  if (!response.ok) {
    throw new Error(
      `Ошибка получения данных: HTTP ${response.status}`,
    );
  }

  return response;
}

export async function apiGet<T>(
  endpoint: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await getResponse(
    endpoint,
    signal,
  );

  return (await response.json()) as T;
}

export async function apiGetBlob(
  endpoint: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const response = await getResponse(
    endpoint,
    signal,
  );

  return response.blob();
}

// ==========================================
// Запросы с поддержкой авторизации
// ==========================================

export async function apiAuthenticatedRequest(
  endpoint: string,
  options: RequestInit = {},
): Promise<Response> {
  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      credentials: 'include',
    },
  );

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `Ошибка выполнения запроса: HTTP ${response.status}`,
    );
  }

  return response;
}
