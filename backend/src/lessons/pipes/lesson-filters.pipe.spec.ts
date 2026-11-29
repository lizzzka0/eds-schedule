import { BadRequestException } from '@nestjs/common';

import { LessonFiltersPipe } from './lesson-filters.pipe';
import { LessonFiltersDto } from '../dto/lesson-filters.dto';

describe('LessonFiltersPipe', () => {
  let pipe: LessonFiltersPipe;

  beforeEach(() => {
    pipe = new LessonFiltersPipe();
  });

  // ==========================================
  // Создание и преобразование параметров
  // ==========================================

  // BE-44
  it('BE-44: экземпляр LessonFiltersPipe должен быть создан', () => {
    expect(pipe).toBeDefined();
  });

  // BE-45
  it('BE-45: отсутствие параметров должно возвращать пустой DTO', () => {
    const result = pipe.transform({});

    expect(result).toEqual(new LessonFiltersDto());
  });

  // BE-46
  it('BE-46: корректный идентификатор учебной недели должен преобразовываться в число', () => {
    const result = pipe.transform({
      academicWeekId: '6',
    });

    expect(result).toEqual(
      new LessonFiltersDto(6),
    );
  });

  // BE-47
  it('BE-47: корректный идентификатор группы должен преобразовываться в число', () => {
    const result = pipe.transform({
      studyGroupId: '16',
    });

    expect(result).toEqual(
      new LessonFiltersDto(undefined, 16),
    );
  });

  // BE-48
  it('BE-48: корректный идентификатор преподавателя должен преобразовываться в число', () => {
    const result = pipe.transform({
      teacherId: '4',
    });

    expect(result).toEqual(
      new LessonFiltersDto(
        undefined,
        undefined,
        4,
      ),
    );
  });

  // BE-49
  it('BE-49: корректный идентификатор аудитории должен преобразовываться в число', () => {
    const result = pipe.transform({
      classroomId: '53',
    });

    expect(result).toEqual(
      new LessonFiltersDto(
        undefined,
        undefined,
        undefined,
        53,
      ),
    );
  });

  // BE-50
  it('BE-50: все четыре параметра должны обрабатываться одновременно', () => {
    const result = pipe.transform({
      academicWeekId: '6',
      studyGroupId: '16',
      teacherId: '4',
      classroomId: '53',
    });

    expect(result).toEqual(
      new LessonFiltersDto(6, 16, 4, 53),
    );
  });

  // BE-51
  it('BE-51: результат должен быть экземпляром LessonFiltersDto', () => {
    const result = pipe.transform({
      academicWeekId: '6',
    });

    expect(result).toBeInstanceOf(
      LessonFiltersDto,
    );

    expect(typeof result.academicWeekId)
      .toBe('number');
  });

  // ==========================================
  // Проверка некорректных параметров
  // ==========================================

  // BE-52
  it('BE-52: нулевой идентификатор должен отклоняться', () => {
    expect(() =>
      pipe.transform({
        academicWeekId: '0',
      }),
    ).toThrow(BadRequestException);
  });

  // BE-53
  it('BE-53: отрицательный идентификатор должен отклоняться', () => {
    expect(() =>
      pipe.transform({
        studyGroupId: '-16',
      }),
    ).toThrow(BadRequestException);
  });

  // BE-54
  it('BE-54: дробный идентификатор должен отклоняться', () => {
    expect(() =>
      pipe.transform({
        teacherId: '1.5',
      }),
    ).toThrow(BadRequestException);
  });

  // BE-55
  it('BE-55: текстовый идентификатор должен отклоняться', () => {
    expect(() =>
      pipe.transform({
        classroomId: 'abc',
      }),
    ).toThrow(BadRequestException);
  });

  // BE-56
  it('BE-56: пустая строка должна отклоняться', () => {
    expect(() =>
      pipe.transform({
        teacherId: '',
      }),
    ).toThrow(BadRequestException);
  });

  // BE-57
  it('BE-57: идентификатор с пробелами должен отклоняться', () => {
    for (const value of [' 4', '4 ', ' 4 ', ' ']) {
      expect(() =>
        pipe.transform({
          teacherId: value,
        }),
      ).toThrow(BadRequestException);
    }
  });

  // BE-58
  it('BE-58: идентификатор с ведущими нулями должен отклоняться', () => {
    expect(() =>
      pipe.transform({
        teacherId: '004',
      }),
    ).toThrow(BadRequestException);
  });

  // BE-59
  it('BE-59: повторяющиеся параметры должны отклоняться', () => {
    expect(() =>
      pipe.transform({
        teacherId: ['4', '5'],
      }),
    ).toThrow(BadRequestException);
  });

  // BE-60
  it('BE-60: превышение диапазона INTEGER должно отклоняться', () => {
    for (const value of [
      '2147483648',
      '9007199254740992',
      '999999999999999999999999',
    ]) {
      expect(() =>
        pipe.transform({
          teacherId: value,
        }),
      ).toThrow(BadRequestException);
    }
  });

  // BE-61
  it('BE-61: максимальное значение INTEGER должно приниматься', () => {
    const result = pipe.transform({
      teacherId: '2147483647',
    });

    expect(result.teacherId)
      .toBe(2147483647);
  });

  // BE-62
  it('BE-62: значения неподходящих типов должны отклоняться', () => {
    for (const value of [
      4,
      true,
      false,
      null,
      {},
      [],
    ]) {
      expect(() =>
        pipe.transform({
          teacherId: value,
        }),
      ).toThrow(BadRequestException);
    }
  });

  // BE-63
  it('BE-63: неизвестные параметры должны игнорироваться', () => {
    const result = pipe.transform({
      academicWeekId: '6',
      unknownParameter: 'test',
    });

    expect(result).toEqual(
      new LessonFiltersDto(6),
    );
  });
});
