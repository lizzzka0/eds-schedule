import { apiGet } from './client';

import type { Lesson } from '../types/lesson';
import type { LessonFilters } from '../types/lesson-filters';

export async function fetchLessons(
  filters: LessonFilters = {},
  signal?: AbortSignal,
): Promise<Lesson[]> {
  const params = new URLSearchParams();

  if (filters.academicWeekId !== undefined) {
    params.set(
      'academicWeekId',
      String(filters.academicWeekId),
    );
  }

  if (filters.studyGroupId !== undefined) {
    params.set(
      'studyGroupId',
      String(filters.studyGroupId),
    );
  }

  if (filters.teacherId !== undefined) {
    params.set(
      'teacherId',
      String(filters.teacherId),
    );
  }

  if (filters.classroomId !== undefined) {
    params.set(
      'classroomId',
      String(filters.classroomId),
    );
  }

  const query = params.toString();

  const endpoint = query
    ? `/api/lessons?${query}`
    : '/api/lessons';

  return apiGet<Lesson[]>(endpoint, signal);
}
