import { BadRequestException } from '@nestjs/common';
import { AcademicYearDto, SemesterDto, AcademicWeekDto, PeriodRange, parseDate, parseRouteId } from './academic-period.dto';

describe('AcademicPeriod DTO', () => {
  const year = { name: '2027/2028', startDate: '2027-09-01', endDate: '2028-08-31' };
  const semester = { academicYearId: 1, number: 1, startDate: '2027-09-01', endDate: '2028-01-31' };
  const week = { semesterId: 2, number: 1, startDate: '2027-09-01', endDate: '2027-09-07' };
  it('BE-377: нормализует название учебного года', () => {
    expect(AcademicYearDto.from({ ...year, name: ' 2027/2028 ' }).name).toBe(year.name);
  });

  it('BE-378: преобразует дату в UTC без смещения', () => {
    expect(parseDate('2027-09-01').toISOString()).toBe('2027-09-01T00:00:00.000Z');
  });

  it('BE-379: принимает високосную дату', () => {
    expect(parseDate('2028-02-29').getUTCDate()).toBe(29);
  });

  it('BE-380: отклоняет несуществующие даты', () => {
    for (const value of ['2027-02-29', '2028-02-30', '2027-13-01']) expect(() => parseDate(value)).toThrow(BadRequestException);
  });

  it('BE-381: отклоняет время и неверный формат даты', () => {
    for (const value of ['2027-9-1', '2027-09-01T00:00:00Z', null, 1]) expect(() => parseDate(value)).toThrow(BadRequestException);
  });

  it('BE-382: отклоняет обратный диапазон', () => {
    expect(() => SemesterDto.from({ ...semester, endDate: '2027-08-31' })).toThrow(BadRequestException);
  });

  it('BE-383: принимает однодневный период', () => {
    expect(AcademicWeekDto.from({ ...week, endDate: week.startDate }).endDate).toEqual(parseDate(week.startDate));
  });

  it('BE-384: отклоняет неверный формат года', () => {
    for (const name of ['2027-2028', '2027/2029', '2027/27', 2027]) expect(() => AcademicYearDto.from({ ...year, name })).toThrow(BadRequestException);
  });

  it('BE-385: отклоняет несоответствие названия и календарных дат', () => {
    expect(() => AcademicYearDto.from({ ...year, startDate: '2026-09-01' })).toThrow(BadRequestException);
  });

  it('BE-386: проверяет числовой идентификатор родителя', () => {
    for (const academicYearId of [0, -1, 1.2, '1', 2147483648]) expect(() => SemesterDto.from({ ...semester, academicYearId })).toThrow(BadRequestException);
  });

  it('BE-387: проверяет положительный номер недели', () => {
    for (const number of [0, -1, 1.2, '1', 2147483648]) expect(() => AcademicWeekDto.from({ ...week, number })).toThrow(BadRequestException);
  });

  it('BE-388: создаёт DTO семестра и недели с родителем', () => {
    expect(SemesterDto.from(semester)).toMatchObject({ academicYearId: 1, number: 1 }); expect(AcademicWeekDto.from(week)).toMatchObject({ semesterId: 2, number: 1 });
  });

  it('BE-389: игнорирует посторонние поля', () => {
    expect(AcademicWeekDto.from({ ...week, id: 999 })).not.toHaveProperty('id');
  });

  it('BE-390: отклоняет неверную структуру тела', () => {
    for (const value of [null, [], 1, 'text']) expect(() => AcademicYearDto.from(value)).toThrow(BadRequestException);
  });

  it('BE-391: проверяет идентификатор маршрута', () => {
    expect(parseRouteId('2147483647')).toBe(2147483647); for (const value of ['0', '01', '-1', '1.1', 'abc', '2147483648']) expect(() => parseRouteId(value)).toThrow(BadRequestException);
  });

  it('BE-392: проверяет включение граничных дат', () => {
    const range = PeriodRange.from(year); expect(range.contains(PeriodRange.from(year))).toBe(true); expect(range.contains(PeriodRange.from({ startDate: '2027-08-31', endDate: '2028-08-31' }))).toBe(false);
  });

});
