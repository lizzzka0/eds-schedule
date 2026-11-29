import { apiGet } from './client';

import type { Teacher } from '../types/teacher';

export async function fetchTeachers(
  signal?: AbortSignal,
): Promise<Teacher[]> {
  return apiGet<Teacher[]>(
    '/api/teachers',
    signal,
  );
}
