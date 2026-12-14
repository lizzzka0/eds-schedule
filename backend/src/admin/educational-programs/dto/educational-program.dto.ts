import {
  BadRequestException,
} from '@nestjs/common';

export class EducationalProgramDto {
  constructor(
    public readonly name: string,
  ) {}

  // ==========================================
  // Проверка входных данных
  // ==========================================

  public static from(
    input: unknown,
  ): EducationalProgramDto {
    if (
      typeof input !== 'object' ||
      input === null ||
      Array.isArray(input)
    ) {
      throw new BadRequestException(
        'Некорректные данные образовательной программы',
      );
    }

    const data =
      input as Record<string, unknown>;

    const name =
      this.parseName(data.name);

    return new EducationalProgramDto(
      name,
    );
  }

  // ==========================================
  // Проверка наименования программы
  // ==========================================

  private static parseName(
    value: unknown,
  ): string {
    if (typeof value !== 'string') {
      throw new BadRequestException(
        'Наименование образовательной программы должно быть строкой',
      );
    }

    const normalizedValue =
      value.trim();

    if (
      normalizedValue.length === 0 ||
      normalizedValue.length > 255
    ) {
      throw new BadRequestException(
        'Наименование образовательной программы должно содержать от 1 до 255 символов',
      );
    }

    return normalizedValue;
  }
}