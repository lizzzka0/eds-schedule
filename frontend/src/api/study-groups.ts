import { apiGet } from './client';

import type { StudyGroup } from '../types/study-group';

export async function fetchStudyGroups(
  signal?: AbortSignal,
): Promise<StudyGroup[]> {
  return apiGet<StudyGroup[]>(
    '/api/study-groups',
    signal,
  );
}
