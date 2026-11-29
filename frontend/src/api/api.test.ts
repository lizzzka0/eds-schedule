import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { apiGet } from './client';
import { fetchLessons } from './lessons';
import { fetchAcademicWeeks } from './academic-weeks';
import { fetchStudyGroups } from './study-groups';
import { fetchTeachers } from './teachers';
import { fetchClassrooms } from './classrooms';

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  fetchMock.mockResolvedValue(
    new Response(JSON.stringify([]), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HTTP-клиент', () => {
  it('FE-10: выполняет запрос и возвращает JSON-данные', async () => {
    const data = [
      { id: 1, name: 'Тестовая запись' },
    ];

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(data), {
        status: 200,
      }),
    );

    const result =
      await apiGet<typeof data>('/api/test');

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/test`,
        expect.any(Object),
      );

    expect(result).toEqual(data);
  });

  it('FE-11: обрабатывает HTTP-ошибку 404', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      apiGet('/api/test'),
    ).rejects.toThrow(
      'Ошибка получения данных: HTTP 404',
    );
  });

  it('FE-12: обрабатывает HTTP-ошибку 500', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 500,
      }),
    );

    await expect(
      apiGet('/api/test'),
    ).rejects.toThrow(
      'Ошибка получения данных: HTTP 500',
    );
  });

  it('FE-13: обрабатывает сетевую ошибку', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    );

    await expect(
      apiGet('/api/test'),
    ).rejects.toThrow('Failed to fetch');
  });

  it('FE-14: передаёт сигнал отмены запроса', async () => {
    const controller = new AbortController();

    await apiGet(
      '/api/test',
      controller.signal,
    );

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/test`,
        {
          signal: controller.signal,
        },
      );
  });
});

describe('API расписания', () => {
  it('FE-15: получает занятия без фильтров', async () => {
    await fetchLessons();

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/lessons`,
        expect.any(Object),
      );
  });

  it('FE-16: передаёт фильтр учебной недели', async () => {
    await fetchLessons({
      academicWeekId: 6,
    });

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/lessons?academicWeekId=6`,
        expect.any(Object),
      );
  });

  it('FE-17: формирует запрос со всеми фильтрами', async () => {
    await fetchLessons({
      academicWeekId: 6,
      studyGroupId: 16,
      teacherId: 4,
      classroomId: 53,
    });

    const requestUrl =
      fetchMock.mock.calls[0][0];

    const url = new URL(String(requestUrl));

    expect(url.pathname)
      .toBe('/api/lessons');

    expect(
      Object.fromEntries(url.searchParams),
    ).toEqual({
      academicWeekId: '6',
      studyGroupId: '16',
      teacherId: '4',
      classroomId: '53',
    });
  });

  it('FE-18: исключает неопределённые фильтры из запроса', async () => {
    await fetchLessons({
      academicWeekId: 6,
      studyGroupId: undefined,
      teacherId: undefined,
      classroomId: undefined,
    });

    const requestUrl =
      fetchMock.mock.calls[0][0];

    const url = new URL(String(requestUrl));

    expect(
      Object.fromEntries(url.searchParams),
    ).toEqual({
      academicWeekId: '6',
    });
  });

  it('FE-19: передаёт сигнал отмены при загрузке занятий', async () => {
    const controller = new AbortController();

    await fetchLessons(
      { academicWeekId: 6 },
      controller.signal,
    );

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/lessons?academicWeekId=6`,
        {
          signal: controller.signal,
        },
      );
  });
});

describe('API справочных данных', () => {
  it('FE-20: получает учебные недели', async () => {
    const result = await fetchAcademicWeeks();

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/academic-weeks`,
        expect.any(Object),
      );

    expect(result).toEqual([]);
  });

  it('FE-21: получает учебные группы', async () => {
    const result = await fetchStudyGroups();

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/study-groups`,
        expect.any(Object),
      );

    expect(result).toEqual([]);
  });

  it('FE-22: получает преподавателей', async () => {
    const result = await fetchTeachers();

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/teachers`,
        expect.any(Object),
      );

    expect(result).toEqual([]);
  });

  it('FE-23: получает аудитории', async () => {
    const result = await fetchClassrooms();

    expect(fetchMock)
      .toHaveBeenCalledWith(
        `${API_URL}/api/classrooms`,
        expect.any(Object),
      );

    expect(result).toEqual([]);
  });
});
