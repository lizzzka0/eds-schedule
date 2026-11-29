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
} from '@testing-library/react';

import { WeekNavigation } from './WeekNavigation';

import type {
  AcademicWeek,
} from '../types/academic-week';

import { formatWeekRange } from '../utils/date';

/* Фиксируем текущую дату */

vi.mock('../utils/date', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../utils/date')>();

  return {
    ...actual,

    getTodayDate: () => '2026-11-25',

    findCurrentAcademicWeek: (
      weeks: AcademicWeek[],
      today: string = '2026-11-25',
    ) =>
      actual.findCurrentAcademicWeek(
        weeks,
        today,
      ),
  };
});

/* Тестовые учебные недели */

const firstWeek: AcademicWeek = {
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

const secondWeek: AcademicWeek = {
  ...firstWeek,
  id: 7,
  number: 14,
  startDate: '2026-11-30',
  endDate: '2026-12-06',
  hasPublishedSchedule: false,
};

const thirdWeek: AcademicWeek = {
  ...firstWeek,
  id: 8,
  number: 15,
  startDate: '2026-12-07',
  endDate: '2026-12-13',
  hasPublishedSchedule: false,
};

const weeks = [
  firstWeek,
  secondWeek,
  thirdWeek,
];

afterEach(() => {
  cleanup();
});

/* Тестирование навигации */

describe('WeekNavigation', () => {
  it('FE-43: отображает выбранную учебную неделю', () => {
    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={firstWeek.id}
        onWeekChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: formatWeekRange(
          firstWeek.startDate,
          firstWeek.endDate,
        ),
      }),
    ).toBeTruthy();

    expect(
      screen.getByText(/Учебная неделя №13/),
    ).toBeTruthy();

    expect(
      screen.getByText(/2026\/2027 учебный год/),
    ).toBeTruthy();
  });

  it('FE-44: переключает расписание на предыдущую неделю', () => {
    const onWeekChange = vi.fn();

    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={secondWeek.id}
        onWeekChange={onWeekChange}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Предыдущая учебная неделя',
      }),
    );

    expect(onWeekChange)
      .toHaveBeenCalledOnce();

    expect(onWeekChange)
      .toHaveBeenCalledWith(firstWeek.id);
  });

  it('FE-45: переключает расписание на следующую неделю', () => {
    const onWeekChange = vi.fn();

    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={secondWeek.id}
        onWeekChange={onWeekChange}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Следующая учебная неделя',
      }),
    );

    expect(onWeekChange)
      .toHaveBeenCalledOnce();

    expect(onWeekChange)
      .toHaveBeenCalledWith(thirdWeek.id);
  });

  it('FE-46: блокирует переход за пределы первой недели', () => {
    const onWeekChange = vi.fn();

    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={firstWeek.id}
        onWeekChange={onWeekChange}
      />,
    );

    const previousButton =
      screen.getByRole('button', {
        name: 'Предыдущая учебная неделя',
      }) as HTMLButtonElement;

    expect(previousButton.disabled)
      .toBe(true);

    fireEvent.click(previousButton);

    expect(onWeekChange)
      .not.toHaveBeenCalled();
  });

  it('FE-47: блокирует переход за пределы последней недели', () => {
    const onWeekChange = vi.fn();

    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={thirdWeek.id}
        onWeekChange={onWeekChange}
      />,
    );

    const nextButton =
      screen.getByRole('button', {
        name: 'Следующая учебная неделя',
      }) as HTMLButtonElement;

    expect(nextButton.disabled)
      .toBe(true);

    fireEvent.click(nextButton);

    expect(onWeekChange)
      .not.toHaveBeenCalled();
  });

  it('FE-48: позволяет выбрать неделю из раскрывающегося списка', () => {
    const onWeekChange = vi.fn();

    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={firstWeek.id}
        onWeekChange={onWeekChange}
      />,
    );

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Учебная неделя',
      }),
      {
        target: {
          value: String(thirdWeek.id),
        },
      },
    );

    expect(onWeekChange)
      .toHaveBeenCalledWith(thirdWeek.id);
  });

  it('FE-49: возвращает пользователя к текущей неделе', () => {
    const onWeekChange = vi.fn();

    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={thirdWeek.id}
        onWeekChange={onWeekChange}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Текущая неделя',
      }),
    );

    expect(onWeekChange)
      .toHaveBeenCalledWith(firstWeek.id);
  });

  it('FE-50: блокирует кнопку текущей недели, если она уже выбрана', () => {
    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={firstWeek.id}
        onWeekChange={vi.fn()}
      />,
    );

    const currentButton =
      screen.getByRole('button', {
        name: 'Текущая неделя',
      }) as HTMLButtonElement;

    expect(currentButton.disabled)
      .toBe(true);
  });

  it('FE-51: отображает статус опубликованного расписания', () => {
    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={firstWeek.id}
        onWeekChange={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        'Расписание опубликовано',
      ),
    ).toBeTruthy();
  });

  it('FE-52: отображает статус неопубликованного расписания', () => {
    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={secondWeek.id}
        onWeekChange={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        'Расписание пока не опубликовано',
      ),
    ).toBeTruthy();
  });

  it('FE-53: правильно упорядочивает неотсортированный список недель', () => {
    const onWeekChange = vi.fn();

    render(
      <WeekNavigation
        weeks={[
          thirdWeek,
          firstWeek,
          secondWeek,
        ]}
        selectedWeekId={secondWeek.id}
        onWeekChange={onWeekChange}
      />,
    );

    const options =
      screen.getAllByRole('option');

    expect(
      options.map(
        (option) =>
          (option as HTMLOptionElement).value,
      ),
    ).toEqual(['6', '7', '8']);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Следующая учебная неделя',
      }),
    );

    expect(onWeekChange)
      .toHaveBeenCalledWith(thirdWeek.id);
  });

  it('FE-54: не отображает навигацию при отсутствии выбранной недели', () => {
    render(
      <WeekNavigation
        weeks={weeks}
        selectedWeekId={999}
        onWeekChange={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole('combobox'),
    ).toBeNull();

    expect(
      screen.queryByRole('button'),
    ).toBeNull();
  });
});
