import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import App from './App';

import { fetchLessons } from './api/lessons';
import { fetchAcademicWeeks } from './api/academic-weeks';
import { fetchStudyGroups } from './api/study-groups';
import { fetchTeachers } from './api/teachers';
import { fetchClassrooms } from './api/classrooms';

import type { AcademicWeek } from './types/academic-week';
import type { Lesson } from './types/lesson';
import type { StudyGroup } from './types/study-group';
import type { Teacher } from './types/teacher';
import type { Classroom } from './types/classroom';

/* Моделирование методов REST API */

vi.mock('./api/lessons', () => ({
  fetchLessons: vi.fn(),
}));

vi.mock('./api/academic-weeks', () => ({
  fetchAcademicWeeks: vi.fn(),
}));

vi.mock('./api/study-groups', () => ({
  fetchStudyGroups: vi.fn(),
}));

vi.mock('./api/teachers', () => ({
  fetchTeachers: vi.fn(),
}));

vi.mock('./api/classrooms', () => ({
  fetchClassrooms: vi.fn(),
}));

/* Тестовые данные */

const publishedWeek: AcademicWeek = {
  id: 6,
  number: 13,
  startDate: '2026-11-23',
  endDate: '2026-11-29',
  semesterId: 1,
  semesterNumber: 1,
  academicYearId: 6,
  academicYear: '2026/2027',
  hasPublishedSchedule: true,
};

const unpublishedWeek: AcademicWeek = {
  ...publishedWeek,
  id: 7,
  number: 14,
  startDate: '2026-11-30',
  endDate: '2026-12-06',
  hasPublishedSchedule: false,
};

const studyGroup: StudyGroup = {
  id: 16,
  name: 'ДЕМО-Б1',
  programId: 1,
  programName: 'Демонстрационная программа',
  studyForm: 'FULL_TIME',
};

const teacher: Teacher = {
  id: 4,
  lastName: 'Иванов',
  firstName: 'Александр',
  middleName: 'Сергеевич',
  fullName: 'Иванов Александр Сергеевич',
  title: null,
};

const classroom: Classroom = {
  id: 53,
  number: 'ДЕМО-101',
  name: 'Учебная аудитория',
  capacity: 30,
};

const lesson: Lesson = {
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

/* Подготовка окружения перед каждым тестом */

beforeEach(() => {
  vi.resetAllMocks();

  localStorage.clear();

  vi.mocked(fetchAcademicWeeks)
    .mockResolvedValue([publishedWeek]);

  vi.mocked(fetchStudyGroups)
    .mockResolvedValue([studyGroup]);

  vi.mocked(fetchTeachers)
    .mockResolvedValue([teacher]);

  vi.mocked(fetchClassrooms)
    .mockResolvedValue([classroom]);

  vi.mocked(fetchLessons)
    .mockResolvedValue([lesson]);
});

afterEach(() => {
  cleanup();
});

/* Тестирование главного компонента */

describe('App', () => {
  it('FE-01: отображает состояние загрузки справочников', () => {
    vi.mocked(fetchAcademicWeeks)
      .mockImplementation(
        () =>
          new Promise<AcademicWeek[]>(
            () => undefined,
          ),
      );

    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'Загрузка данных',
      }),
    ).toBeTruthy();
  });

  it('FE-02: отображает опубликованное расписание', async () => {
    render(<App />);

    expect(
      await screen.findByRole('article', {
        name: /Церковнославянский язык/,
      }),
    ).toBeTruthy();

    expect(
      screen.getByText(
        'Расписание опубликовано',
      ),
    ).toBeTruthy();

    expect(
      screen.getByText(
        'Занятий за неделю: 1',
      ),
    ).toBeTruthy();
  });

  it('FE-03: обрабатывает ошибку загрузки справочников и повторный запрос', async () => {
    vi.mocked(fetchAcademicWeeks)
      .mockRejectedValueOnce(
        new Error('Сервер недоступен'),
      );

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Не удалось загрузить данные',
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Повторить загрузку',
      }),
    );

    expect(
      await screen.findByRole('article', {
        name: /Церковнославянский язык/,
      }),
    ).toBeTruthy();
  });

  it('FE-04: обрабатывает отсутствие учебных недель', async () => {
    vi.mocked(fetchAcademicWeeks)
      .mockResolvedValue([]);

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Учебные недели отсутствуют',
      }),
    ).toBeTruthy();

    expect(fetchLessons).not.toHaveBeenCalled();
  });

  it('FE-05: не загружает неопубликованное расписание', async () => {
    vi.mocked(fetchAcademicWeeks)
      .mockResolvedValue([unpublishedWeek]);

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Расписание пока не опубликовано',
      }),
    ).toBeTruthy();

    expect(fetchLessons).not.toHaveBeenCalled();
  });

  it('FE-06: обрабатывает ошибку загрузки занятий и повторный запрос', async () => {
    vi.mocked(fetchLessons)
      .mockRejectedValueOnce(
        new Error('Ошибка получения занятий'),
      );

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Не удалось загрузить расписание',
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Повторить загрузку',
      }),
    );

    expect(
      await screen.findByRole('article', {
        name: /Церковнославянский язык/,
      }),
    ).toBeTruthy();
  });

  it('FE-07: отображает сообщение при отсутствии занятий', async () => {
    vi.mocked(fetchLessons)
      .mockResolvedValue([]);

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Занятия не найдены',
      }),
    ).toBeTruthy();

    expect(
      screen.queryByRole('article'),
    ).toBeNull();
  });

  it('FE-08: передаёт выбранный фильтр и сохраняет неделю при сбросе', async () => {
    render(<App />);

    await screen.findByRole('article', {
      name: /Церковнославянский язык/,
    });

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Аудитория',
      }),
      {
        target: {
          value: String(classroom.id),
        },
      },
    );

    await waitFor(() => {
      expect(fetchLessons)
        .toHaveBeenLastCalledWith(
          expect.objectContaining({
            academicWeekId: publishedWeek.id,
            classroomId: classroom.id,
          }),
          expect.anything(),
        );
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Сбросить фильтры',
      }),
    );

    await waitFor(() => {
      expect(fetchLessons)
        .toHaveBeenLastCalledWith(
          expect.objectContaining({
            academicWeekId: publishedWeek.id,
            classroomId: undefined,
          }),
          expect.anything(),
        );
    });
  });

  it('FE-09: переключает режимы просмотра без дополнительных запросов', async () => {
    render(<App />);

    await screen.findByRole('article', {
      name: /Церковнославянский язык/,
    });

    const initialRequestCount =
      vi.mocked(fetchLessons).mock.calls.length;

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Таблица',
      }),
    );

    expect(
      screen.getByRole('table', {
        name: 'Расписание учебной недели №13',
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'День',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /понедельник, 23 ноября/i,
      }),
    );

    expect(
      screen.getByRole('article', {
        name: /Церковнославянский язык/,
      }),
    ).toBeTruthy();

    expect(
      screen.queryByRole('table'),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Неделя',
      }),
    );

    expect(
      screen.getByRole('article', {
        name: /Церковнославянский язык/,
      }),
    ).toBeTruthy();

    expect(fetchLessons)
      .toHaveBeenCalledTimes(
        initialRequestCount,
      );
  });
});

/* ==========================================
   Интеграция экспорта расписания
   ========================================== */

describe('App — экспорт расписания', () => {
  it('FE-141: отображает экспорт для опубликованного расписания', async () => {
    render(<App />);

    expect(
      await screen.findByRole('button', {
        name: 'Экспорт в календарь (.ics)',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('region', {
        name: 'Экспорт расписания',
      }),
    ).toBeTruthy();
  });

  it('FE-142: скрывает экспорт для неопубликованной недели', async () => {
    vi.mocked(fetchAcademicWeeks)
      .mockResolvedValue([unpublishedWeek]);

    render(<App />);

    await screen.findByRole('heading', {
      name: 'Расписание пока не опубликовано',
    });

    expect(
      screen.queryByRole('button', {
        name: 'Экспорт в календарь (.ics)',
      }),
    ).toBeNull();
  });

  it('FE-143: скрывает экспорт при отсутствии занятий', async () => {
    vi.mocked(fetchLessons)
      .mockResolvedValue([]);

    render(<App />);

    await screen.findByRole('heading', {
      name: 'Занятия не найдены',
    });

    expect(
      screen.queryByRole('button', {
        name: 'Экспорт в календарь (.ics)',
      }),
    ).toBeNull();
  });

  it('FE-144: скрывает экспорт во время загрузки расписания', async () => {
    vi.mocked(fetchLessons)
      .mockImplementation(
        () => new Promise<Lesson[]>(
          () => undefined,
        ),
      );

    render(<App />);

    await screen.findByRole('heading', {
      name: 'Загрузка расписания',
    });

    expect(
      screen.queryByRole('button', {
        name: 'Экспорт в календарь (.ics)',
      }),
    ).toBeNull();
  });

  it('FE-145: восстанавливает возможность экспорта после сброса фильтров', async () => {
    render(<App />);

    await screen.findByRole('button', {
      name: 'Экспорт в календарь (.ics)',
    });

    vi.mocked(fetchLessons)
      .mockResolvedValueOnce([]);

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Аудитория',
      }),
      {
        target: {
          value: String(classroom.id),
        },
      },
    );

    await screen.findByRole('heading', {
      name: 'Занятия не найдены',
    });

    expect(
      screen.queryByRole('button', {
        name: 'Экспорт в календарь (.ics)',
      }),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Сбросить фильтры',
      }),
    );

    expect(
      await screen.findByRole('button', {
        name: 'Экспорт в календарь (.ics)',
      }),
    ).toBeTruthy();
  });
});
