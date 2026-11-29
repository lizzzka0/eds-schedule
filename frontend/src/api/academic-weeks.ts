import { apiGet } from './client';

import type { AcademicWeek } from '../types/academic-week';

export async function fetchAcademicWeeks(
  signal?: AbortSignal,
): Promise<AcademicWeek[]> {
  return apiGet<AcademicWeek[]>(
    '/api/academic-weeks',
    signal,
  );
}
