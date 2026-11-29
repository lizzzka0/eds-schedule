import { apiGet } from './client';

import type { Classroom } from '../types/classroom';

export async function fetchClassrooms(
  signal?: AbortSignal,
): Promise<Classroom[]> {
  return apiGet<Classroom[]>(
    '/api/classrooms',
    signal,
  );
}
