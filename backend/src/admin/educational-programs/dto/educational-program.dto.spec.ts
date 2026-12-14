import {
  BadRequestException,
} from '@nestjs/common';

import {
  EducationalProgramDto,
} from './educational-program.dto';

describe('EducationalProgramDto', () => {
  // ==========================================
  // Корректные данные
  // ==========================================

  it('BE-289: создаёт DTO из корректных данных', () => {
    const dto =
      EducationalProgramDto.from({
        name: 'Теология',
      });

    expect(dto)
      .toBeInstanceOf(EducationalProgramDto);

    expect(dto.name)
      .toBe('Теология');
  });

  it('BE-290: удаляет пробелы в начале и конце наименования', () => {
    const dto =
      EducationalProgramDto.from({
        name: '  Теология  ',
      });

    expect(dto.name)
      .toBe('Теология');
  });

  it('BE-291: допускает наименование из одного символа', () => {
    const dto =
      EducationalProgramDto.from({
        name: 'А',
      });

    expect(dto.name)
      .toBe('А');
  });

  it('BE-292: допускает наименование из 255 символов', () => {
    const name =
      'А'.repeat(255);

    const dto =
      EducationalProgramDto.from({
        name,
      });

    expect(dto.name)
      .toBe(name);

    expect(dto.name)
      .toHaveLength(255);
  });

  // ==========================================
  // Проверка структуры входных данных
  // ==========================================

  it('BE-293: отклоняет некорректную структуру входных данных', () => {
    const invalidInputs = [
      null,
      undefined,
      [],
      'Теология',
      123,
      true,
    ];

    for (const input of invalidInputs) {
      expect(() =>
        EducationalProgramDto.from(input),
      ).toThrow(BadRequestException);
    }
  });

  // ==========================================
  // Проверка наименования
  // ==========================================

  it('BE-294: отклоняет отсутствующее наименование', () => {
    expect(() =>
      EducationalProgramDto.from({}),
    ).toThrow(BadRequestException);
  });

  it('BE-295: отклоняет пустое наименование', () => {
    expect(() =>
      EducationalProgramDto.from({
        name: '',
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-296: отклоняет наименование из пробелов', () => {
    expect(() =>
      EducationalProgramDto.from({
        name: '   ',
      }),
    ).toThrow(BadRequestException);
  });

  it('BE-297: отклоняет наименование некорректного типа', () => {
    const invalidNames = [
      123,
      true,
      null,
      undefined,
      [],
      {},
    ];

    for (const name of invalidNames) {
      expect(() =>
        EducationalProgramDto.from({
          name,
        }),
      ).toThrow(BadRequestException);
    }
  });

  it('BE-298: отклоняет наименование длиннее 255 символов', () => {
    expect(() =>
      EducationalProgramDto.from({
        name: 'А'.repeat(256),
      }),
    ).toThrow(BadRequestException);
  });

  // ==========================================
  // Дополнительные проверки
  // ==========================================

  it('BE-299: проверяет длину после нормализации строки', () => {
    const name =
      'А'.repeat(255);

    const dto =
      EducationalProgramDto.from({
        name: `  ${name}  `,
      });

    expect(dto.name)
      .toBe(name);

    expect(dto.name)
      .toHaveLength(255);
  });

  it('BE-300: игнорирует дополнительные поля входного объекта', () => {
    const dto =
      EducationalProgramDto.from({
        id: 999,
        name: 'Теология',
        isActive: false,
      });

    expect(dto).toEqual(
      new EducationalProgramDto(
        'Теология',
      ),
    );

    expect(dto)
      .not.toHaveProperty('id');

    expect(dto)
      .not.toHaveProperty('isActive');
  });
});