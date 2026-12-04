import {
  BadRequestException,
} from '@nestjs/common';

import {
  ClassroomDto,
} from './classroom.dto';

describe('ClassroomDto', () => {
  const validData = {
    number: '101',
    name: 'Учебная аудитория',
    capacity: 30,
    isActive: true,
  };

  it('BE-172: принимает корректные данные', () => {
    const result =
      ClassroomDto.from(validData);

    expect(result)
      .toBeInstanceOf(ClassroomDto);

    expect(result)
      .toEqual(validData);
  });

  it('BE-173: удаляет лишние пробелы', () => {
    const result = ClassroomDto.from({
      ...validData,
      number: ' 101 ',
      name: ' Учебная аудитория ',
    });

    expect(result.number).toBe('101');

    expect(result.name)
      .toBe('Учебная аудитория');
  });

  it('BE-174: отклоняет некорректное тело запроса', () => {
    for (const value of [
      null,
      undefined,
      [],
      '101',
      101,
    ]) {
      expect(() =>
        ClassroomDto.from(value),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-175: отклоняет отсутствующий или нестроковый номер', () => {
    for (const number of [
      undefined,
      null,
      101,
    ]) {
      expect(() =>
        ClassroomDto.from({
          ...validData,
          number,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-176: отклоняет пустой номер аудитории', () => {
    expect(() =>
      ClassroomDto.from({
        ...validData,
        number: '   ',
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-177: проверяет максимальную длину номера', () => {
    expect(
      ClassroomDto.from({
        ...validData,
        number: '1'.repeat(30),
      }).number,
    ).toHaveLength(30);

    expect(() =>
      ClassroomDto.from({
        ...validData,
        number: '1'.repeat(31),
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-178: допускает отсутствие наименования и вместимости', () => {
    const result = ClassroomDto.from({
      number: '102',
      isActive: true,
    });

    expect(result.name).toBeNull();

    expect(result.capacity).toBeNull();
  });

  it('BE-179: преобразует пустое наименование в null', () => {
    const result = ClassroomDto.from({
      ...validData,
      name: '   ',
      capacity: null,
    });

    expect(result.name).toBeNull();

    expect(result.capacity).toBeNull();
  });

  it('BE-180: проверяет тип и длину наименования', () => {
    expect(
      ClassroomDto.from({
        ...validData,
        name: 'А'.repeat(150),
      }).name,
    ).toHaveLength(150);

    for (const name of [
      123,
      true,
      [],
      'А'.repeat(151),
    ]) {
      expect(() =>
        ClassroomDto.from({
          ...validData,
          name,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-181: отклоняет некорректную вместимость', () => {
    for (const capacity of [
      0,
      -1,
      2.5,
      '30',
      NaN,
      Infinity,
      2147483648,
    ]) {
      expect(() =>
        ClassroomDto.from({
          ...validData,
          capacity,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-182: принимает допустимые значения вместимости и активности', () => {
    expect(
      ClassroomDto.from({
        ...validData,
        capacity: 1,
        isActive: false,
      }),
    ).toMatchObject({
      capacity: 1,
      isActive: false,
    });

    expect(
      ClassroomDto.from({
        ...validData,
        capacity: 2147483647,
      }).capacity,
    ).toBe(2147483647);
  });

  it('BE-183: отклоняет некорректный статус активности', () => {
    for (const isActive of [
      undefined,
      null,
      'true',
      'false',
      1,
      0,
    ]) {
      expect(() =>
        ClassroomDto.from({
          ...validData,
          isActive,
        }),
      ).toThrow(BadRequestException);
    }
  });
});
