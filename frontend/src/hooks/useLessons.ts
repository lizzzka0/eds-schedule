import { useEffect, useState } from 'react';

import { fetchLessons } from '../api/lessons';

import type { Lesson } from '../types/lesson';
import type { LessonFilters } from '../types/lesson-filters';

interface LessonsResult {
  readonly requestKey: string;
  readonly lessons: Lesson[];
  readonly error: string | null;
}

export function useLessons(
  filters: LessonFilters,
  enabled: boolean = true,
) {
  const [result, setResult] =
    useState<LessonsResult | null>(null);

  const [reloadKey, setReloadKey] =
    useState(0);

  const {
    academicWeekId,
    studyGroupId,
    teacherId,
    classroomId,
  } = filters;

  const requestKey = JSON.stringify([
    academicWeekId,
    studyGroupId,
    teacherId,
    classroomId,
    enabled,
    reloadKey,
  ]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    async function loadLessons() {
      try {
        const data = await fetchLessons(
          {
            academicWeekId,
            studyGroupId,
            teacherId,
            classroomId,
          },
          controller.signal,
        );

        if (!controller.signal.aborted) {
          setResult({
            requestKey,
            lessons: data,
            error: null,
          });
        }
      } catch (error: unknown) {
        if (!controller.signal.aborted) {
          setResult({
            requestKey,
            lessons: [],
            error:
              error instanceof Error
                ? error.message
                : 'Не удалось загрузить расписание',
          });
        }
      }
    }

    void loadLessons();

    return () => {
      controller.abort();
    };
  }, [
    academicWeekId,
    studyGroupId,
    teacherId,
    classroomId,
    enabled,
    requestKey,
  ]);

  const currentResult =
    enabled && result?.requestKey === requestKey
      ? result
      : null;

  function reload() {
    setReloadKey((previous) => previous + 1);
  }

  return {
    lessons: currentResult?.lessons ?? [],
    isLoading: enabled && currentResult === null,
    error: currentResult?.error ?? null,
    reload,
  };
}
