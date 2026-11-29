import {
  afterEach,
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
  within,
} from '@testing-library/react';

import { LessonCard } from './LessonCard';
import { DaySchedule } from './DaySchedule';
import { WeekSchedule } from './WeekSchedule';
import { WeekScheduleTable } from './WeekScheduleTable';
import { ScheduleView } from './ScheduleView';

import type { Lesson } from '../types/lesson';
import type { AcademicWeek } from '../types/academic-week';

/* Фиксируем текущую дату */

vi.mock('../utils/date', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../utils/date')>();

  return {
    ...actual,
    getTodayDate: () => '2026-11-25',
  };
});

/* Тестовые данные */

const week: AcademicWeek = {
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

const firstLesson: Lesson = {
  id: 4,
  date: '2026-11-23',
  startTime: '09:00',
  endTime: '10:30',
  discipline: 'Церковнославянский язык',
  lessonType: 'Практическое занятие',
  teacher: 'Иванов Александр Сергеевич',
  studyGroup: 'ДЕМО-Б1 — Подгруппа 1',
  classroom: 'ДЕМО-101',
};

const parallelLesson: Lesson = {
  ...firstLesson,
  id: 5,
  discipline: 'Церковное пение',
  teacher: 'Кузнецова Анна Игоревна',
  studyGroup: 'ДЕМО-Б1 — Подгруппа 2',
  classroom: 'ДЕМО-203',
};

const laterLesson: Lesson = {
  ...firstLesson,
  id: 6,
  startTime: '10:45',
  endTime: '12:15',
  discipline: 'Ветхий Завет',
  lessonType: 'Лекция',
  studyGroup: 'ДЕМО-Б2',
  classroom: 'ДЕМО-201',
};

const wednesdayLesson: Lesson = {
  ...firstLesson,
  id: 7,
  date: '2026-11-25',
  discipline: 'История Русской Церкви',
  lessonType: 'Семинар',
};

const outsideLesson: Lesson = {
  ...firstLesson,
  id: 8,
  date: '2026-12-01',
  discipline: 'Занятие другой недели',
};

const lessons: Lesson[] = [
  laterLesson,
  wednesdayLesson,
  parallelLesson,
  firstLesson,
];

afterEach(() => {
  cleanup();
});

/* ==========================================
   Карточка занятия
   ========================================== */

describe('LessonCard', () => {
  it('FE-69: отображает название дисциплины и вид занятия', () => {
    render(<LessonCard lesson={firstLesson} />);

    expect(
      screen.getByRole('heading', {
        name: firstLesson.discipline,
      }),
    ).toBeTruthy();

    expect(
      screen.getByText(firstLesson.lessonType),
    ).toBeTruthy();
  });

  it('FE-70: отображает время начала и окончания занятия', () => {
    const { container } = render(
      <LessonCard lesson={firstLesson} />,
    );

    const times =
      container.querySelectorAll('time');

    expect(times).toHaveLength(2);

    expect(times[0].textContent)
      .toBe('09:00');

    expect(times[1].textContent)
      .toBe('10:30');

    expect(
      times[0].getAttribute('datetime'),
    ).toBe('09:00');
  });

  it('FE-71: отображает группу, преподавателя и аудиторию', () => {
    render(<LessonCard lesson={firstLesson} />);

    expect(
      screen.getByText(firstLesson.studyGroup),
    ).toBeTruthy();

    expect(
      screen.getByText(firstLesson.teacher),
    ).toBeTruthy();

    expect(
      screen.getByText(firstLesson.classroom),
    ).toBeTruthy();
  });

  it('FE-72: применяет компактное оформление', () => {
    render(
      <LessonCard
        lesson={firstLesson}
        compact
      />,
    );

    const card = screen.getByRole('article');

    expect(
      card.classList.contains(
        'lesson-card--compact',
      ),
    ).toBe(true);
  });

  it('FE-73: применяет оформление согласно виду занятия', () => {
    const types = [
      ['Лекция', 'lecture'],
      ['Семинар', 'seminar'],
      ['Практическое занятие', 'practical'],
      ['Консультация', 'consultation'],
      ['Экзамен', 'exam'],
      ['Зачёт', 'credit'],
      ['Неизвестный вид', 'default'],
    ];

    const { rerender } = render(
      <LessonCard lesson={firstLesson} />,
    );

    for (const [lessonType, className] of types) {
      rerender(
        <LessonCard
          lesson={{
            ...firstLesson,
            lessonType,
          }}
        />,
      );

      expect(
        screen
          .getByRole('article')
          .classList.contains(
            `lesson-card--${className}`,
          ),
      ).toBe(true);
    }
  });
});

/* ==========================================
   Дневное расписание
   ========================================== */

describe('DaySchedule', () => {
  it('FE-74: отображает только занятия выбранного дня', () => {
    render(
      <DaySchedule
        date="2026-11-23"
        lessons={lessons}
      />,
    );

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(3);

    expect(
      screen.queryByText(
        wednesdayLesson.discipline,
      ),
    ).toBeNull();
  });

  it('FE-75: сортирует занятия по времени и идентификатору', () => {
    render(
      <DaySchedule
        date="2026-11-23"
        lessons={lessons}
      />,
    );

    const headings = screen.getAllByRole(
      'heading',
      { level: 3 },
    );

    expect(
      headings.map(
        (heading) => heading.textContent,
      ),
    ).toEqual([
      firstLesson.discipline,
      parallelLesson.discipline,
      laterLesson.discipline,
    ]);
  });

  it('FE-76: отображает количество занятий за день', () => {
    render(
      <DaySchedule
        date="2026-11-23"
        lessons={lessons}
      />,
    );

    expect(
      screen.getByText(
        'Количество занятий: 3',
      ),
    ).toBeTruthy();
  });

  it('FE-77: отображает сообщение при отсутствии занятий', () => {
    render(
      <DaySchedule
        date="2026-11-29"
        lessons={lessons}
      />,
    );

    expect(
      screen.getByText(
        'На выбранный день занятия не найдены.',
      ),
    ).toBeTruthy();

    expect(
      screen.queryByRole('article'),
    ).toBeNull();
  });

  it('FE-78: обновляет расписание при изменении даты', () => {
    const { rerender } = render(
      <DaySchedule
        date="2026-11-23"
        lessons={lessons}
      />,
    );

    rerender(
      <DaySchedule
        date="2026-11-25"
        lessons={lessons}
      />,
    );

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1);

    expect(
      screen.getByText(
        wednesdayLesson.discipline,
      ),
    ).toBeTruthy();
  });
});

/* ==========================================
   Недельное списочное представление
   ========================================== */

describe('WeekSchedule', () => {
  it('FE-79: отображает все семь дней учебной недели', () => {
    render(
      <WeekSchedule
        week={week}
        lessons={lessons}
      />,
    );

    expect(
      screen.getAllByRole('heading', {
        level: 2,
      }),
    ).toHaveLength(7);
  });

  it('FE-80: отображает все занятия учебной недели', () => {
    render(
      <WeekSchedule
        week={week}
        lessons={lessons}
      />,
    );

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(4);
  });

  it('FE-81: выделяет текущий календарный день', () => {
    render(
      <WeekSchedule
        week={week}
        lessons={lessons}
      />,
    );

    const todayLabel =
      screen.getByText('Сегодня');

    const daySection =
      todayLabel.closest('section');

    expect(
      daySection?.classList.contains(
        'week-schedule__day--today',
      ),
    ).toBe(true);

    expect(
      daySection?.textContent,
    ).toContain('среда, 25 ноября');
  });

  it('FE-82: отображает сообщение для каждого дня без занятий', () => {
    render(
      <WeekSchedule
        week={week}
        lessons={[]}
      />,
    );

    expect(
      screen.getAllByText(
        'Занятия не найдены.',
      ),
    ).toHaveLength(7);

    expect(
      screen.queryByRole('article'),
    ).toBeNull();
  });

  it('FE-83: исключает занятия за пределами выбранной недели', () => {
    render(
      <WeekSchedule
        week={week}
        lessons={[...lessons, outsideLesson]}
      />,
    );

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(4);

    expect(
      screen.queryByText(
        outsideLesson.discipline,
      ),
    ).toBeNull();
  });
});

/* ==========================================
   Недельное табличное представление
   ========================================== */

describe('WeekScheduleTable', () => {
  it('FE-84: формирует таблицу с названием учебной недели', () => {
    render(
      <WeekScheduleTable
        week={week}
        lessons={lessons}
      />,
    );

    expect(
      screen.getByRole('table', {
        name: 'Расписание учебной недели №13',
      }),
    ).toBeTruthy();
  });

  it('FE-85: формирует семь столбцов дней и столбец времени', () => {
    render(
      <WeekScheduleTable
        week={week}
        lessons={lessons}
      />,
    );

    expect(
      screen.getAllByRole('columnheader'),
    ).toHaveLength(8);
  });

  it('FE-86: формирует уникальные отсортированные интервалы времени', () => {
    render(
      <WeekScheduleTable
        week={week}
        lessons={lessons}
      />,
    );

    const timeHeaders =
      screen.getAllByRole('rowheader');

    expect(timeHeaders).toHaveLength(2);

    expect(
      timeHeaders[0].textContent,
    ).toContain('09:00');

    expect(
      timeHeaders[1].textContent,
    ).toContain('10:45');
  });

  it('FE-87: помещает параллельные занятия в одну ячейку', () => {
    render(
      <WeekScheduleTable
        week={week}
        lessons={lessons}
      />,
    );

    const firstRow = screen
      .getAllByRole('rowheader')[0]
      .closest('tr');

    expect(firstRow).not.toBeNull();

    const cells = within(firstRow!)
      .getAllByRole('cell');

    const mondayCell = cells[0];

    expect(
      within(mondayCell)
        .getAllByRole('article'),
    ).toHaveLength(2);

    expect(
      within(mondayCell).getByText(
        firstLesson.discipline,
      ),
    ).toBeTruthy();

    expect(
      within(mondayCell).getByText(
        parallelLesson.discipline,
      ),
    ).toBeTruthy();
  });

  it('FE-88: не дублирует занятия и исключает другую неделю', () => {
    render(
      <WeekScheduleTable
        week={week}
        lessons={[...lessons, outsideLesson]}
      />,
    );

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(4);

    expect(
      screen.queryByText(
        outsideLesson.discipline,
      ),
    ).toBeNull();
  });

  it('FE-89: обозначает текущий день в заголовке таблицы', () => {
    render(
      <WeekScheduleTable
        week={week}
        lessons={lessons}
      />,
    );

    const todayHeader = screen
      .getByText('Сегодня')
      .closest('th');

    expect(
      todayHeader?.classList.contains(
        'schedule-table__today',
      ),
    ).toBe(true);
  });

  it('FE-90: обрабатывает отсутствие занятий', () => {
    render(
      <WeekScheduleTable
        week={week}
        lessons={[]}
      />,
    );

    expect(
      screen.getByText(
        'На выбранную неделю занятия не найдены.',
      ),
    ).toBeTruthy();

    expect(
      screen.queryByRole('table'),
    ).toBeNull();
  });
});

/* ==========================================
   Переключение представлений
   ========================================== */

describe('ScheduleView', () => {
  it('FE-91: по умолчанию открывает недельное представление', () => {
    render(
      <ScheduleView
        week={week}
        lessons={lessons}
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Неделя',
      }).getAttribute('aria-pressed'),
    ).toBe('true');

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(4);
  });

  it('FE-92: переключается на табличное представление', () => {
    render(
      <ScheduleView
        week={week}
        lessons={lessons}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Таблица',
      }),
    );

    expect(
      screen.getByRole('table'),
    ).toBeTruthy();
  });

  it('FE-93: открывает текущий день в дневном представлении', () => {
    render(
      <ScheduleView
        week={week}
        lessons={lessons}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'День',
      }),
    );

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1);

    expect(
      screen.getByText(
        wednesdayLesson.discipline,
      ),
    ).toBeTruthy();
  });

  it('FE-94: позволяет выбрать другой календарный день', () => {
    render(
      <ScheduleView
        week={week}
        lessons={lessons}
      />,
    );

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
      screen.getAllByRole('article'),
    ).toHaveLength(3);
  });

  it('FE-95: сохраняет выбранный режим при смене учебной недели', () => {
    const { rerender } = render(
      <ScheduleView
        week={week}
        lessons={lessons}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Таблица',
      }),
    );

    const nextWeek: AcademicWeek = {
      ...week,
      id: 7,
      number: 14,
      startDate: '2026-11-30',
      endDate: '2026-12-06',
    };

    rerender(
      <ScheduleView
        week={nextWeek}
        lessons={[outsideLesson]}
      />,
    );

    expect(
      screen.getByRole('table', {
        name: 'Расписание учебной недели №14',
      }),
    ).toBeTruthy();

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1);
  });
});
