import {
  BadRequestException,
} from '@nestjs/common';

import {
  TeacherDto,
} from './teacher.dto';

describe('TeacherDto', () => {
  const validData = {
    lastName: 'Иванов',
    firstName: 'Александр',
    middleName: 'Сергеевич',
    title: 'Доцент',
    isActive: true,
  };

  // ==========================================
  // Корректные данные
  // ==========================================

  it('BE-240: создаёт DTO из корректных данных', () => {
    const dto = TeacherDto.from(validData);

    expect(dto).toBeInstanceOf(TeacherDto);

    expect(dto).toEqual(validData);
  });

  it('BE-241: удаляет лишние пробелы по краям строк', () => {
    const dto = TeacherDto.from({
      lastName: ' Иванов ',
      firstName: ' Александр ',
      middleName: ' Сергеевич ',
      title: ' Доцент ',
      isActive: true,
    });

    expect(dto).toEqual(validData);
  });

  it('BE-242: допускает отсутствие необязательных полей', () => {
    const dto = TeacherDto.from({
      lastName: 'Иванов',
      firstName: 'Александр',
      isActive: true,
    });

    expect(dto.middleName).toBeNull();
    expect(dto.title).toBeNull();
  });

  it('BE-243: преобразует пустые необязательные строки в null', () => {
    const dto = TeacherDto.from({
      ...validData,
      middleName: '   ',
      title: '',
    });

    expect(dto.middleName).toBeNull();
    expect(dto.title).toBeNull();
  });

  it('BE-244: допускает null в необязательных полях', () => {
    const dto = TeacherDto.from({
      ...validData,
      middleName: null,
      title: null,
    });

    expect(dto.middleName).toBeNull();
    expect(dto.title).toBeNull();
  });

  it('BE-245: допускает неактивного преподавателя', () => {
    const dto = TeacherDto.from({
      ...validData,
      isActive: false,
    });

    expect(dto.isActive).toBe(false);
  });

  // ==========================================
  // Проверка входного объекта
  // ==========================================

  it('BE-246: отклоняет некорректный входной объект', () => {
    for (const input of [
      null,
      undefined,
      [],
      'Преподаватель',
      123,
      true,
    ]) {
      expect(() =>
        TeacherDto.from(input),
      ).toThrow(BadRequestException);
    }
  });

  // ==========================================
  // Проверка фамилии
  // ==========================================

  it('BE-247: отклоняет отсутствующую фамилию', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        lastName: undefined,
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-248: отклоняет пустую фамилию', () => {
    for (const lastName of ['', '   ']) {
      expect(() =>
        TeacherDto.from({
          ...validData,
          lastName,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-249: отклоняет фамилию неверного типа', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        lastName: 123,
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-250: отклоняет фамилию длиннее 100 символов', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        lastName: 'А'.repeat(101),
      }),
    ).toThrow(BadRequestException);
  });

  // ==========================================
  // Проверка имени
  // ==========================================

  it('BE-251: отклоняет отсутствующее имя', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        firstName: undefined,
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-252: отклоняет пустое имя', () => {
    for (const firstName of ['', '   ']) {
      expect(() =>
        TeacherDto.from({
          ...validData,
          firstName,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-253: отклоняет имя неверного типа', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        firstName: 123,
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-254: отклоняет имя длиннее 100 символов', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        firstName: 'А'.repeat(101),
      }),
    ).toThrow(BadRequestException);
  });

  // ==========================================
  // Проверка отчества
  // ==========================================

  it('BE-255: отклоняет отчество неверного типа', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        middleName: 123,
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-256: отклоняет отчество длиннее 100 символов', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        middleName: 'А'.repeat(101),
      }),
    ).toThrow(BadRequestException);
  });

  // ==========================================
  // Проверка звания или титула
  // ==========================================

  it('BE-257: отклоняет титул неверного типа', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        title: 123,
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-258: отклоняет титул длиннее 150 символов', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        title: 'А'.repeat(151),
      }),
    ).toThrow(BadRequestException);
  });

  // ==========================================
  // Граничные значения
  // ==========================================

  it('BE-259: допускает максимальную длину строковых полей', () => {
    const dto = TeacherDto.from({
      lastName: 'А'.repeat(100),
      firstName: 'Б'.repeat(100),
      middleName: 'В'.repeat(100),
      title: 'Г'.repeat(150),
      isActive: true,
    });

    expect(dto.lastName).toHaveLength(100);
    expect(dto.firstName).toHaveLength(100);
    expect(dto.middleName).toHaveLength(100);
    expect(dto.title).toHaveLength(150);
  });

  // ==========================================
  // Проверка статуса активности
  // ==========================================

  it('BE-260: отклоняет отсутствующий статус активности', () => {
    expect(() =>
      TeacherDto.from({
        ...validData,
        isActive: undefined,
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-261: отклоняет статус активности неверного типа', () => {
    for (const isActive of [
      'true',
      'false',
      1,
      0,
      null,
    ]) {
      expect(() =>
        TeacherDto.from({
          ...validData,
          isActive,
        }),
      ).toThrow(BadRequestException);
    }
  });
});