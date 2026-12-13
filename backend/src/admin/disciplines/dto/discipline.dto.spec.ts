import {
  BadRequestException,
} from '@nestjs/common';

import {
  DisciplineDto,
} from './discipline.dto';

describe('DisciplineDto', () => {
  const validData = {
    name: 'История Церкви',
    shortName: 'ИЦ',
    isActive: true,
  };

  it('BE-206: принимает корректные данные', () => {
    const result =
      DisciplineDto.from(validData);

    expect(result)
      .toBeInstanceOf(DisciplineDto);

    expect(result)
      .toEqual(validData);
  });

  it('BE-207: удаляет лишние пробелы', () => {
    const result = DisciplineDto.from({
      ...validData,
      name: ' История Церкви ',
      shortName: ' ИЦ ',
    });

    expect(result.name)
      .toBe('История Церкви');

    expect(result.shortName)
      .toBe('ИЦ');
  });

  it('BE-208: отклоняет некорректное тело запроса', () => {
    for (const value of [
      null,
      undefined,
      [],
      'Дисциплина',
      123,
    ]) {
      expect(() =>
        DisciplineDto.from(value),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-209: отклоняет отсутствующее или нестроковое наименование', () => {
    for (const name of [
      undefined,
      null,
      123,
      true,
      [],
    ]) {
      expect(() =>
        DisciplineDto.from({
          ...validData,
          name,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-210: отклоняет пустое наименование', () => {
    for (const name of ['', '   ']) {
      expect(() =>
        DisciplineDto.from({
          ...validData,
          name,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-211: проверяет максимальную длину наименования', () => {
    expect(
      DisciplineDto.from({
        ...validData,
        name: 'А'.repeat(255),
      }).name,
    ).toHaveLength(255);

    expect(() =>
      DisciplineDto.from({
        ...validData,
        name: 'А'.repeat(256),
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-212: допускает отсутствие сокращённого наименования', () => {
    const result = DisciplineDto.from({
      name: 'История Церкви',
      isActive: true,
    });

    expect(result.shortName)
      .toBeNull();
  });

  it('BE-213: преобразует пустое сокращённое наименование в null', () => {
    for (const shortName of [
      '',
      '   ',
      null,
    ]) {
      const result = DisciplineDto.from({
        ...validData,
        shortName,
      });

      expect(result.shortName)
        .toBeNull();
    }
  });

  it('BE-214: отклоняет некорректный тип сокращённого наименования', () => {
    for (const shortName of [
      123,
      true,
      [],
      {},
    ]) {
      expect(() =>
        DisciplineDto.from({
          ...validData,
          shortName,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-215: проверяет длину сокращённого наименования', () => {
    expect(
      DisciplineDto.from({
        ...validData,
        shortName: 'А'.repeat(100),
      }).shortName,
    ).toHaveLength(100);

    expect(() =>
      DisciplineDto.from({
        ...validData,
        shortName: 'А'.repeat(101),
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-216: принимает допустимые статусы активности', () => {
    for (const isActive of [
      true,
      false,
    ]) {
      expect(
        DisciplineDto.from({
          ...validData,
          isActive,
        }).isActive,
      ).toBe(isActive);
    }
  });

  it('BE-217: отклоняет некорректный статус активности', () => {
    for (const isActive of [
      undefined,
      null,
      'true',
      'false',
      1,
      0,
    ]) {
      expect(() =>
        DisciplineDto.from({
          ...validData,
          isActive,
        }),
      ).toThrow(BadRequestException);
    }
  });
});