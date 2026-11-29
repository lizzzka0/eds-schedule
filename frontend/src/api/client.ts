const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000';

export async function apiGet<T>(
  endpoint: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(
    `${API_URL}${endpoint}`,
    { signal },
  );

  if (!response.ok) {
    throw new Error(
      `Ошибка получения данных: HTTP ${response.status}`,
    );
  }

  return (await response.json()) as T;
}
