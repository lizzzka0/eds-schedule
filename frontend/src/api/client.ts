const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000';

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
