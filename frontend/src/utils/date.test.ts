import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  getTodayDate,
  formatDate,
  formatDay,
  formatWeekRange,
  getWeekDates,
  findCurrentAcademicWeek,
  selectInitialAcademicWeek,
} from './date';

import type {
  AcademicWeek,
} from '../types/academic-week';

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

/* Определение текущей даты */

describe('getTodayDate', () => {
  it('FE-24: возвращает дату в формате YYYY-MM-DD', () => {
    const date = new Date(
      '2026-11-29T10:00:00Z',
    );

    expect(getTodayDate(date))
      .toBe('2026-11-29');
  });

  it('FE-25: учитывает переход на следующий день в Екатеринбурге', () => {
    const date = new Date(
      '2026-11-29T19:30:00Z',
    );

    expect(getTodayDate(date))
      .toBe('2026-11-30');
  });
});

/* Форматирование дат */

describe('Форматирование дат', () => {
  it('FE-26: форматирует дату на русском языке', () => {
    expect(formatDate('2026-11-23'))
      .toMatch(
        /^23 ноября 2026\s*г\.$/,
      );
  });

  it('FE-27: отображает день недели и дату', () => {
    expect(formatDay('2026-11-23'))
      .toBe('понедельник, 23 ноября');
  });

  it('FE-28: форматирует диапазон учебной недели', () => {
    expect(
      formatWeekRange(
        '2026-11-30',
        '2026-12-06',
      ),
    ).toBe(
      `${formatDate('2026-11-30')} — ${formatDate('2026-12-06')}`,
    );
  });
});

/* Формирование календарных дней */

describe('getWeekDates', () => {
  it('FE-29: формирует семь дней учебной недели', () => {
    expect(
      getWeekDates(
        '2026-11-23',
        '2026-11-29',
      ),
    ).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ]);
  });

  it('FE-30: корректно обрабатывает переход между месяцами', () => {
    expect(
      getWeekDates(
        '2026-11-30',
        '2026-12-06',
      ),
    ).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('FE-31: корректно обрабатывает переход между годами', () => {
    expect(
      getWeekDates(
        '2026-12-28',
        '2027-01-03',
      ),
    ).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('FE-32: возвращает одну дату при одинаковых границах', () => {
    expect(
      getWeekDates(
        '2026-11-23',
        '2026-11-23',
      ),
    ).toEqual([
      '2026-11-23',
    ]);
  });

  it('FE-33: возвращает пустой массив при обратном диапазоне', () => {
    expect(
      getWeekDates(
        '2026-11-29',
        '2026-11-23',
      ),
    ).toEqual([]);
  });
});

/* Поиск текущей учебной недели */

describe('findCurrentAcademicWeek', () => {
  it('FE-34: находит неделю по текущей дате', () => {
    expect(
      findCurrentAcademicWeek(
        weeks,
        '2026-11-25',
      ),
    ).toEqual(firstWeek);
  });

  it('FE-35: учитывает первый и последний дни недели', () => {
    expect(
      findCurrentAcademicWeek(
        weeks,
        '2026-11-23',
      ),
    ).toEqual(firstWeek);

    expect(
      findCurrentAcademicWeek(
        weeks,
        '2026-11-29',
      ),
    ).toEqual(firstWeek);
  });

  it('FE-36: возвращает undefined при отсутствии подходящей недели', () => {
    expect(
      findCurrentAcademicWeek(
        weeks,
        '2026-12-20',
      ),
    ).toBeUndefined();
  });
});

/* Выбор начальной учебной недели */

describe('selectInitialAcademicWeek', () => {
  it('FE-37: выбирает текущую учебную неделю', () => {
    expect(
      selectInitialAcademicWeek(
        weeks,
        '2026-11-25',
      ),
    ).toEqual(firstWeek);
  });

  it('FE-38: выбирает текущую неделю даже при отсутствии публикации', () => {
    expect(
      selectInitialAcademicWeek(
        weeks,
        '2026-12-02',
      ),
    ).toEqual(secondWeek);
  });

  it('FE-39: выбирает ближайшую будущую неделю', () => {
    expect(
      selectInitialAcademicWeek(
        weeks,
        '2026-11-20',
      ),
    ).toEqual(firstWeek);
  });

  it('FE-40: выбирает последнюю неделю при отсутствии будущих недель', () => {
    expect(
      selectInitialAcademicWeek(
        weeks,
        '2026-12-20',
      ),
    ).toEqual(thirdWeek);
  });

  it('FE-41: обрабатывает неотсортированный список недель', () => {
    expect(
      selectInitialAcademicWeek(
        [
          thirdWeek,
          firstWeek,
          secondWeek,
        ],
        '2026-11-20',
      ),
    ).toEqual(firstWeek);
  });

  it('FE-42: возвращает undefined при отсутствии учебных недель', () => {
    expect(
      selectInitialAcademicWeek(
        [],
        '2026-11-29',
      ),
    ).toBeUndefined();
  });
});
