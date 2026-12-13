import {
  BadRequestException,
} from '@nestjs/common';

export class DisciplineDto {
  constructor(
    public readonly name: string,
    public readonly shortName: string | null,
    public readonly isActive: boolean,
  ) {}

  public static from(
    input: unknown,
  ): DisciplineDto {
    if (
      typeof input !== 'object' ||
      input === null ||
      Array.isArray(input)
    ) {
      throw new BadRequestException(
        'Некорректные данные дисциплины',
      );
    }

    const data =
      input as Record<string, unknown>;

    // Проверка полного наименования

    if (typeof data.name !== 'string') {
      throw new BadRequestException(
        'Необходимо указать наименование дисциплины',
      );
    }

    const name = data.name.trim();

    if (
      name.length === 0 ||
      name.length > 255
    ) {
      throw new BadRequestException(
        'Наименование дисциплины должно содержать от 1 до 255 символов',
      );
    }

    // Проверка сокращённого наименования

    let shortName: string | null = null;

    if (
      data.shortName !== undefined &&
      data.shortName !== null
    ) {
      if (typeof data.shortName !== 'string') {
        throw new BadRequestException(
          'Сокращённое наименование должно быть строкой',
        );
      }

      shortName =
        data.shortName.trim() || null;

      if (
        shortName !== null &&
        shortName.length > 100
      ) {
        throw new BadRequestException(
          'Сокращённое наименование не должно превышать 100 символов',
        );
      }
    }

    // Проверка статуса активности

    if (typeof data.isActive !== 'boolean') {
      throw new BadRequestException(
        'Необходимо указать статус активности дисциплины',
      );
    }

    return new DisciplineDto(
      name,
      shortName,
      data.isActive,
    );
  }
}