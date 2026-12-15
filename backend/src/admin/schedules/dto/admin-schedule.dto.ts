import { BadRequestException } from '@nestjs/common';

export class AdminScheduleDto {
  constructor(public readonly academicWeekId: number) {}

  public static from(input: unknown): AdminScheduleDto {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new BadRequestException('Некорректные данные расписания');
    }
    const data = input as Record<string, unknown>;
    if (typeof data.academicWeekId !== 'number' || !Number.isInteger(data.academicWeekId) || data.academicWeekId < 1 || data.academicWeekId > 2147483647) {
      throw new BadRequestException('Выберите учебную неделю');
    }
    return new AdminScheduleDto(data.academicWeekId);
  }

  public static parseId(value: unknown): number {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) {
      throw new BadRequestException('Требуется положительный целочисленный идентификатор');
    }
    return Number(value);
  }
}
