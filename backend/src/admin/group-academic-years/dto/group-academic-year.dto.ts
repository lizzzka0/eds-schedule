import { BadRequestException } from '@nestjs/common';

function positiveInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647) {
    throw new BadRequestException(`${field}: требуется положительное целое число`);
  }
  return value;
}

export class GroupAcademicYearDto {
  constructor(
    public readonly studyGroupId: number,
    public readonly academicYearId: number,
    public readonly course: number,
  ) {}

  public static from(input: unknown): GroupAcademicYearDto {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new BadRequestException('Некорректные данные принадлежности группы к учебному году');
    }
    const data = input as Record<string, unknown>;
    return new GroupAcademicYearDto(
      positiveInteger(data.studyGroupId, 'Учебная группа'),
      positiveInteger(data.academicYearId, 'Учебный год'),
      positiveInteger(data.course, 'Курс'),
    );
  }

  public static routeId(value: string): number {
    if (!/^[1-9]\d*$/.test(value)) throw new BadRequestException('Некорректный идентификатор');
    return positiveInteger(Number(value), 'Идентификатор');
  }
}
