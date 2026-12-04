import {
  BadRequestException,
} from '@nestjs/common';

export class ClassroomDto {
  constructor(
    public readonly number: string,
    public readonly name: string | null,
    public readonly capacity: number | null,
    public readonly isActive: boolean,
  ) {}

  public static from(
    input: unknown,
  ): ClassroomDto {
    if (
      typeof input !== 'object' ||
      input === null ||
      Array.isArray(input)
    ) {
      throw new BadRequestException(
        'Некорректные данные аудитории',
      );
    }

    const data =
      input as Record<string, unknown>;

    // Проверка номера аудитории

    if (typeof data.number !== 'string') {
      throw new BadRequestException(
        'Необходимо указать номер аудитории',
      );
    }

    const number = data.number.trim();

    if (
      number.length === 0 ||
      number.length > 30
    ) {
      throw new BadRequestException(
        'Номер аудитории должен содержать от 1 до 30 символов',
      );
    }

    // Проверка наименования

    let name: string | null = null;

    if (
      data.name !== undefined &&
      data.name !== null
    ) {
      if (typeof data.name !== 'string') {
        throw new BadRequestException(
          'Наименование аудитории должно быть строкой',
        );
      }

      name = data.name.trim() || null;

      if (
        name !== null &&
        name.length > 150
      ) {
        throw new BadRequestException(
          'Наименование не должно превышать 150 символов',
        );
      }
    }

    // Проверка вместимости

    let capacity: number | null = null;

    if (
      data.capacity !== undefined &&
      data.capacity !== null
    ) {
      if (
        typeof data.capacity !== 'number' ||
        !Number.isInteger(data.capacity) ||
        data.capacity <= 0 ||
        data.capacity > 2147483647
      ) {
        throw new BadRequestException(
          'Вместимость должна быть положительным целым числом',
        );
      }

      capacity = data.capacity;
    }

    // Проверка активности

    if (typeof data.isActive !== 'boolean') {
      throw new BadRequestException(
        'Необходимо указать статус активности аудитории',
      );
    }

    return new ClassroomDto(
      number,
      name,
      capacity,
      data.isActive,
    );
  }
}
