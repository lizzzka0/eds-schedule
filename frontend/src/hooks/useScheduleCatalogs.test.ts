import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  cleanup,
  renderHook,
  waitFor,
} from '@testing-library/react';

import { useScheduleCatalogs } from './useScheduleCatalogs';

import { fetchAcademicWeeks } from '../api/academic-weeks';
import { fetchStudyGroups } from '../api/study-groups';
import { fetchTeachers } from '../api/teachers';
import { fetchClassrooms } from '../api/classrooms';

import type { AcademicWeek } from '../types/academic-week';
import type { StudyGroup } from '../types/study-group';
import type { Teacher } from '../types/teacher';
import type { Classroom } from '../types/classroom';

vi.mock('../api/academic-weeks', () => ({
  fetchAcademicWeeks: vi.fn(),
}));

vi.mock('../api/study-groups', () => ({
  fetchStudyGroups: vi.fn(),
}));

vi.mock('../api/teachers', () => ({
  fetchTeachers: vi.fn(),
}));

vi.mock('../api/classrooms', () => ({
  fetchClassrooms: vi.fn(),
}));

const weeks: AcademicWeek[] = [
  {
    id: 6,
    number: 13,
    startDate: '2026-11-23',
    endDate: '2026-11-29',
    semesterId: 1,
    semesterNumber: 1,
    academicYearId: 6,
    academicYear: '2026/2027',
    hasPublishedSchedule: true,
  },
];

const groups: StudyGroup[] = [
  {
    id: 16,
    name: 'ДЕМО-Б1',
    programId: 1,
    programName: 'Демонстрационная программа',
    studyForm: 'FULL_TIME',
  },
];

const teachers: Teacher[] = [
  {
    id: 4,
    lastName: 'Иванов',
    firstName: 'Александр',
    middleName: 'Сергеевич',
    fullName: 'Иванов Александр Сергеевич',
    title: null,
  },
];

const classrooms: Classroom[] = [
  {
    id: 53,
    number: 'ДЕМО-101',
    name: 'Учебная аудитория',
    capacity: 30,
  },
];

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(fetchAcademicWeeks)
    .mockResolvedValue(weeks);

  vi.mocked(fetchStudyGroups)
    .mockResolvedValue(groups);

  vi.mocked(fetchTeachers)
    .mockResolvedValue(teachers);

  vi.mocked(fetchClassrooms)
    .mockResolvedValue(classrooms);
});

afterEach(() => {
  cleanup();
});

describe('useScheduleCatalogs', () => {
  it('FE-102: устанавливает состояние загрузки', () => {
    vi.mocked(fetchAcademicWeeks)
      .mockImplementation(
        () => new Promise<AcademicWeek[]>(
          () => undefined,
        ),
      );

    const { result } = renderHook(
      () => useScheduleCatalogs(),
    );

    expect(result.current.isLoading).toBe(true);

    expect(result.current.academicWeeks).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('FE-103: успешно загружает все четыре справочника', async () => {
    const { result } = renderHook(
      () => useScheduleCatalogs(),
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.academicWeeks)
      .toEqual(weeks);

    expect(result.current.studyGroups)
      .toEqual(groups);

    expect(result.current.teachers)
      .toEqual(teachers);

    expect(result.current.classrooms)
      .toEqual(classrooms);

    expect(result.current.error).toBeNull();
  });

  it('FE-104: обрабатывает ошибку загрузки справочника', async () => {
    vi.mocked(fetchTeachers)
      .mockRejectedValueOnce(
        new Error('Ошибка загрузки преподавателей'),
      );

    const { result } = renderHook(
      () => useScheduleCatalogs(),
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error)
      .toBe('Ошибка загрузки преподавателей');
  });

  it('FE-105: повторно загружает справочники после ошибки', async () => {
    vi.mocked(fetchAcademicWeeks)
      .mockRejectedValueOnce(
        new Error('Сервер недоступен'),
      );

    const { result } = renderHook(
      () => useScheduleCatalogs(),
    );

    await waitFor(() => {
      expect(result.current.error)
        .toBe('Сервер недоступен');
    });

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);

      expect(result.current.error).toBeNull();

      expect(result.current.academicWeeks)
        .toEqual(weeks);
    });

    expect(fetchAcademicWeeks)
      .toHaveBeenCalledTimes(2);
  });

  it('FE-106: обрабатывает ошибку неизвестного типа', async () => {
    vi.mocked(fetchClassrooms)
      .mockRejectedValueOnce('Неизвестная ошибка');

    const { result } = renderHook(
      () => useScheduleCatalogs(),
    );

    await waitFor(() => {
      expect(result.current.error)
        .toBe('Не удалось загрузить справочные данные');
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('FE-107: отменяет запросы при размонтировании', () => {
    vi.mocked(fetchAcademicWeeks)
      .mockImplementation(
        () => new Promise<AcademicWeek[]>(
          () => undefined,
        ),
      );

    const { unmount } = renderHook(
      () => useScheduleCatalogs(),
    );

    const weekSignal =
      vi.mocked(fetchAcademicWeeks).mock.calls[0][0];

    const groupSignal =
      vi.mocked(fetchStudyGroups).mock.calls[0][0];

    const teacherSignal =
      vi.mocked(fetchTeachers).mock.calls[0][0];

    const classroomSignal =
      vi.mocked(fetchClassrooms).mock.calls[0][0];

    expect(weekSignal).toBeDefined();

    expect(groupSignal).toBe(weekSignal);
    expect(teacherSignal).toBe(weekSignal);
    expect(classroomSignal).toBe(weekSignal);

    expect(weekSignal?.aborted).toBe(false);

    unmount();

    expect(weekSignal?.aborted).toBe(true);
  });
});
