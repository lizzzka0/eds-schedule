import { apiGetBlob } from './client';

import type {
  LessonFilters,
} from '../types/lesson-filters';

export async function fetchCalendar(
  filters: LessonFilters,
  signal?: AbortSignal,
): Promise<Blob> {
  if (filters.academicWeekId === undefined) {
    throw new Error(
      'Для экспорта необходимо выбрать учебную неделю',
    );
  }

  const params = new URLSearchParams();

  params.set(
    'academicWeekId',
    String(filters.academicWeekId),
  );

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

  return apiGetBlob(
    `/api/calendar/export?${params.toString()}`,
    signal,
  );
}
