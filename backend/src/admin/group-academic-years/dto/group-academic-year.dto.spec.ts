import { BadRequestException } from '@nestjs/common';
import { GroupAcademicYearDto } from './group-academic-year.dto';

describe('GroupAcademicYearDto', () => {
  const input = { studyGroupId: 1, academicYearId: 2, course: 3 };
  it('BE-445: создаёт DTO из корректных данных', () => {
    expect(GroupAcademicYearDto.from(input)).toEqual(new GroupAcademicYearDto(1, 2, 3));
  });

  it('BE-446: отклоняет некорректную структуру', () => {
    for (const data of [null, undefined, [], 'text', 1]) expect(() => GroupAcademicYearDto.from(data)).toThrow(BadRequestException);
  });

  it('BE-447: проверяет идентификатор группы', () => {
    for (const value of [0, -1, 1.2, '1', null, 2147483648]) expect(() => GroupAcademicYearDto.from({ ...input, studyGroupId: value })).toThrow(BadRequestException);
  });

  it('BE-448: проверяет идентификатор года', () => {
    for (const value of [0, -1, 1.2, '1', undefined, 2147483648]) expect(() => GroupAcademicYearDto.from({ ...input, academicYearId: value })).toThrow(BadRequestException);
  });

  it('BE-449: отклоняет некорректный курс', () => {
    for (const value of [0, -1, 1.5, '2', undefined, Infinity, 2147483648]) expect(() => GroupAcademicYearDto.from({ ...input, course: value })).toThrow(BadRequestException);
  });

  it('BE-450: принимает граничные значения курса', () => {
    for (const course of [1, 2147483647]) expect(GroupAcademicYearDto.from({ ...input, course }).course).toBe(course);
  });

  it('BE-451: игнорирует лишние свойства', () => {
    expect(GroupAcademicYearDto.from({ ...input, id: 99 })).toEqual(new GroupAcademicYearDto(1, 2, 3));
  });

  it('BE-452: проверяет маршрутный идентификатор', () => {
    expect(GroupAcademicYearDto.routeId('2147483647')).toBe(2147483647); for (const value of ['', '01', '0', '-1', '1.5', 'abc', '2147483648']) expect(() => GroupAcademicYearDto.routeId(value)).toThrow(BadRequestException);
  });
});
