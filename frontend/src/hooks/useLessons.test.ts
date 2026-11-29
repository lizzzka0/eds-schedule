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

import { useLessons } from './useLessons';
import { fetchLessons } from '../api/lessons';

import type { Lesson } from '../types/lesson';

vi.mock('../api/lessons', () => ({
  fetchLessons: vi.fn(),
}));

const firstLesson: Lesson = {
  id: 4,
  date: '2026-11-23',
  startTime: '09:00',
  endTime: '10:30',
  discipline: 'Церковнославянский язык',
  lessonType: 'Практическое занятие',
  teacher: 'Иванов Александр Сергеевич',
  studyGroup: 'ДЕМО-Б1',
  classroom: 'ДЕМО-101',
};

const secondLesson: Lesson = {
  ...firstLesson,
  id: 5,
  date: '2026-11-30',
  discipline: 'Церковное пение',
};

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(fetchLessons)
    .mockResolvedValue([firstLesson]);
});

afterEach(() => {
  cleanup();
});

describe('useLessons', () => {
  it('FE-108: не загружает занятия при отключённом запросе', () => {
    const { result } = renderHook(
      () => useLessons(
        { academicWeekId: 6 },
        false,
      ),
    );

    expect(fetchLessons).not.toHaveBeenCalled();

    expect(result.current.lessons).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('FE-109: отображает загрузку и успешно получает занятия', async () => {
    const { result } = renderHook(
      () => useLessons({ academicWeekId: 6 }),
    );

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.lessons)
      .toEqual([firstLesson]);

    expect(result.current.error).toBeNull();
  });

  it('FE-110: передаёт все параметры фильтрации', async () => {
    const filters = {
      academicWeekId: 6,
      studyGroupId: 16,
      teacherId: 4,
      classroomId: 53,
    };

    const { result } = renderHook(
      () => useLessons(filters),
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(fetchLessons)
      .toHaveBeenCalledWith(
        filters,
        expect.anything(),
      );
  });

  it('FE-111: корректно обрабатывает пустой результат', async () => {
    vi.mocked(fetchLessons)
      .mockResolvedValueOnce([]);

    const { result } = renderHook(
      () => useLessons({ academicWeekId: 6 }),
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.lessons).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('FE-112: обрабатывает ошибку и повторяет запрос', async () => {
    vi.mocked(fetchLessons)
      .mockRejectedValueOnce(
        new Error('Ошибка получения расписания'),
      );

    const { result } = renderHook(
      () => useLessons({ academicWeekId: 6 }),
    );

    await waitFor(() => {
      expect(result.current.error)
        .toBe('Ошибка получения расписания');
    });

    expect(result.current.isLoading).toBe(false);

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(result.current.error).toBeNull();

      expect(result.current.lessons)
        .toEqual([firstLesson]);

      expect(result.current.isLoading).toBe(false);
    });

    expect(fetchLessons)
      .toHaveBeenCalledTimes(2);
  });

  it('FE-113: игнорирует результат устаревшего запроса', async () => {
    let resolveOldRequest!: (lessons: Lesson[]) => void;

    const oldRequest = new Promise<Lesson[]>(
      (resolve) => {
        resolveOldRequest = resolve;
      },
    );

    vi.mocked(fetchLessons)
      .mockReturnValueOnce(oldRequest)
      .mockResolvedValueOnce([secondLesson]);

    const { result, rerender } = renderHook(
      ({ weekId }) =>
        useLessons({
          academicWeekId: weekId,
        }),
      {
        initialProps: {
          weekId: 6,
        },
      },
    );

    const oldSignal =
      vi.mocked(fetchLessons).mock.calls[0][1];

    rerender({
      weekId: 7,
    });

    expect(oldSignal?.aborted).toBe(true);

    await waitFor(() => {
      expect(result.current.lessons)
        .toEqual([secondLesson]);
    });

    await act(async () => {
      resolveOldRequest([firstLesson]);
    });

    expect(result.current.lessons)
      .toEqual([secondLesson]);

    expect(result.current.error).toBeNull();

    expect(result.current.isLoading).toBe(false);
  });

  it('FE-114: отменяет запрос при размонтировании', () => {
    vi.mocked(fetchLessons)
      .mockImplementation(
        () => new Promise<Lesson[]>(
          () => undefined,
        ),
      );

    const { unmount } = renderHook(
      () => useLessons({
        academicWeekId: 6,
      }),
    );

    const signal =
      vi.mocked(fetchLessons).mock.calls[0][1];

    expect(signal).toBeDefined();
    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
