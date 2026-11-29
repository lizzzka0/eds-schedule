import { useEffect, useState } from 'react';

import { fetchAcademicWeeks } from '../api/academic-weeks';
import { fetchStudyGroups } from '../api/study-groups';
import { fetchTeachers } from '../api/teachers';
import { fetchClassrooms } from '../api/classrooms';

import type { AcademicWeek } from '../types/academic-week';
import type { StudyGroup } from '../types/study-group';
import type { Teacher } from '../types/teacher';
import type { Classroom } from '../types/classroom';

interface ScheduleCatalogs {
  academicWeeks: AcademicWeek[];
  studyGroups: StudyGroup[];
  teachers: Teacher[];
  classrooms: Classroom[];
}

export function useScheduleCatalogs() {
  const [catalogs, setCatalogs] =
    useState<ScheduleCatalogs>({
      academicWeeks: [],
      studyGroups: [],
      teachers: [],
      classrooms: [],
    });

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [reloadKey, setReloadKey] =
    useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCatalogs() {
      setIsLoading(true);
      setError(null);

      try {
        const [
          academicWeeks,
          studyGroups,
          teachers,
          classrooms,
        ] = await Promise.all([
          fetchAcademicWeeks(controller.signal),
          fetchStudyGroups(controller.signal),
          fetchTeachers(controller.signal),
          fetchClassrooms(controller.signal),
        ]);

        if (controller.signal.aborted) {
          return;
        }

        setCatalogs({
          academicWeeks,
          studyGroups,
          teachers,
          classrooms,
        });
      } catch (error: unknown) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : 'Не удалось загрузить справочные данные',
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadCatalogs();

    return () => {
      controller.abort();
    };
  }, [reloadKey]);

  function reload() {
    setReloadKey((previous) => previous + 1);
  }

  return {
    ...catalogs,
    isLoading,
    error,
    reload,
  };
}
