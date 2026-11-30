import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { apiGetBlob } from './client';
import { fetchCalendar } from './calendar';

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

const calendarContent = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//EDS Schedule//Test//RU',
  'BEGIN:VEVENT',
  'UID:lesson-4@eds-schedule.local',
  'DTSTAMP:20261123T030000Z',
  'DTSTART:20261123T040000Z',
  'DTEND:20261123T053000Z',
  'SUMMARY:Церковнославянский язык',
  'END:VEVENT',
  'END:VCALENDAR',
  '',
].join('\r\n');

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  fetchMock.mockImplementation(async () =>
    new Response(calendarContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
      },
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Calendar API', () => {
  it('FE-125: получает календарный файл в формате Blob', async () => {
    const result = await apiGetBlob(
      '/api/calendar/export?academicWeekId=6',
    );

    expect(result.type).toContain('text/calendar');

    expect(await result.text())
      .toBe(calendarContent);
  });

  it('FE-126: обрабатывает HTTP 404', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      fetchCalendar({ academicWeekId: 6 }),
    ).rejects.toThrow(
      'Ошибка получения данных: HTTP 404',
    );
  });

  it('FE-127: обрабатывает сетевую ошибку', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    );

    await expect(
      fetchCalendar({ academicWeekId: 6 }),
    ).rejects.toThrow('Failed to fetch');
  });

  it('FE-128: отклоняет экспорт без учебной недели', async () => {
    await expect(
      fetchCalendar({}),
    ).rejects.toThrow(
      'Для экспорта необходимо выбрать учебную неделю',
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('FE-129: формирует запрос экспорта учебной недели', async () => {
    await fetchCalendar({
      academicWeekId: 6,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/api/calendar/export?academicWeekId=6`,
      expect.any(Object),
    );
  });

  it('FE-130: передаёт все четыре фильтра', async () => {
    await fetchCalendar({
      academicWeekId: 6,
      studyGroupId: 16,
      teacherId: 4,
      classroomId: 53,
    });

    const requestUrl =
      fetchMock.mock.calls[0][0];

    const url = new URL(
      String(requestUrl),
      'http://localhost:3000',
    );

    expect(url.pathname)
      .toBe('/api/calendar/export');

    expect(
      Object.fromEntries(url.searchParams),
    ).toEqual({
      academicWeekId: '6',
      studyGroupId: '16',
      teacherId: '4',
      classroomId: '53',
    });
  });

  it('FE-131: исключает неопределённые параметры', async () => {
    await fetchCalendar({
      academicWeekId: 6,
      studyGroupId: undefined,
      teacherId: 4,
      classroomId: undefined,
    });

    const requestUrl =
      fetchMock.mock.calls[0][0];

    const url = new URL(
      String(requestUrl),
      'http://localhost:3000',
    );

    expect(
      Object.fromEntries(url.searchParams),
    ).toEqual({
      academicWeekId: '6',
      teacherId: '4',
    });
  });

  it('FE-132: передаёт сигнал отмены запроса', async () => {
    const controller = new AbortController();

    await fetchCalendar(
      { academicWeekId: 6 },
      controller.signal,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/api/calendar/export?academicWeekId=6`,
      {
        signal: controller.signal,
      },
    );
  });
});
