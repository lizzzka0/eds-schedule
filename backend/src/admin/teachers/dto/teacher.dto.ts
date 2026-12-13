import {
  BadRequestException,
} from '@nestjs/common';

export class TeacherDto {
  constructor(
    public readonly lastName: string,
    public readonly firstName: string,
    public readonly middleName: string | null,
    public readonly title: string | null,
    public readonly isActive: boolean,
  ) {}

  public static from(
    input: unknown,
  ): TeacherDto {
    if (
      typeof input !== 'object' ||
      input === null ||
      Array.isArray(input)
    ) {
      throw new BadRequestException(
        'Некорректные данные преподавателя',
      );
    }

    const data =
      input as Record<string, unknown>;

    // Проверка фамилии

    const lastName =
      this.parseRequiredString(
        data.lastName,
        'Фамилия',
        100,
      );

    // Проверка имени

    const firstName =
      this.parseRequiredString(
        data.firstName,
        'Имя',
        100,
      );

    // Проверка отчества

    const middleName =
      this.parseOptionalString(
        data.middleName,
        'Отчество',
        100,
      );

    // Проверка звания или титула

    const title =
      this.parseOptionalString(
        data.title,
        'Звание или титул',
        150,
      );

    // Проверка статуса активности

    if (typeof data.isActive !== 'boolean') {
      throw new BadRequestException(
        'Необходимо указать статус активности преподавателя',
      );
    }

    return new TeacherDto(
      lastName,
      firstName,
      middleName,
      title,
      data.isActive,
    );
  }

  // ==========================================
  // Проверка обязательных строковых полей
  // ==========================================

  private static parseRequiredString(
    value: unknown,
    fieldName: string,
    maxLength: number,
  ): string {
    if (typeof value !== 'string') {
      throw new BadRequestException(
        `${fieldName}: необходимо указать строковое значение`,
      );
    }

    const normalizedValue =
      value.trim();

    if (
      normalizedValue.length === 0 ||
      normalizedValue.length > maxLength
    ) {
      throw new BadRequestException(
        `${fieldName}: допустимая длина от 1 до ${maxLength} символов`,
      );
    }

    return normalizedValue;
  }

  // ==========================================
  // Проверка необязательных строковых полей
  // ==========================================

  private static parseOptionalString(
    value: unknown,
    fieldName: string,
    maxLength: number,
  ): string | null {
    if (
      value === undefined ||
      value === null
    ) {
      return null;
    }

    if (typeof value !== 'string') {
      throw new BadRequestException(
        `${fieldName}: значение должно быть строкой`,
      );
    }

    const normalizedValue =
      value.trim();

    if (normalizedValue.length === 0) {
      return null;
    }

    if (
      normalizedValue.length > maxLength
    ) {
      throw new BadRequestException(
        `${fieldName}: максимальная длина составляет ${maxLength} символов`,
      );
    }

    return normalizedValue;
  }
}