import { BadRequestException } from '@nestjs/common';

export function parseId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647) {
    throw new BadRequestException('Требуется положительное целое число');
  }
  return value;
}

export function parseRouteId(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) throw new BadRequestException('Некорректный идентификатор');
  return parseId(Number(value));
}

function parseObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException('Некорректные данные учебного периода');
  }
  return value as Record<string, unknown>;
}

export function parseDate(value: unknown): Date {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException('Укажите дату в формате ГГГГ-ММ-ДД');
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('Некорректная календарная дата');
  }
  return date;
}

export class PeriodRange {
  constructor(public readonly startDate: Date, public readonly endDate: Date) {}

  public static from(data: Record<string, unknown>): PeriodRange {
    const start = parseDate(data.startDate);
    const end = parseDate(data.endDate);
    if (start > end) throw new BadRequestException('Дата начала не может быть позднее даты окончания');
    return new PeriodRange(start, end);
  }

  public contains(period: { startDate: Date; endDate: Date }): boolean {
    return this.startDate <= period.startDate && this.endDate >= period.endDate;
  }
}

export class AcademicYearDto extends PeriodRange {
  constructor(public readonly name: string, startDate: Date, endDate: Date) { super(startDate, endDate); }

  public static override from(input: unknown): AcademicYearDto {
    const data = parseObject(input);
    const range = PeriodRange.from(data);
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    if (!/^[1-9]\d{3}\/[1-9]\d{3}$/.test(name)) {
      throw new BadRequestException('Наименование учебного года должно иметь формат ГГГГ/ГГГГ');
    }
    const first = Number(name.slice(0, 4));
    const second = Number(name.slice(5));
    if (second !== first + 1 || range.startDate.getUTCFullYear() !== first || range.endDate.getUTCFullYear() !== second) {
      throw new BadRequestException('Название и даты должны соответствовать двум последовательным календарным годам');
    }
    return new AcademicYearDto(name, range.startDate, range.endDate);
  }
}

export class SemesterDto extends PeriodRange {
  constructor(public readonly academicYearId: number, public readonly number: number, startDate: Date, endDate: Date) { super(startDate, endDate); }

  public static override from(input: unknown): SemesterDto {
    const data = parseObject(input);
    const range = PeriodRange.from(data);
    return new SemesterDto(parseId(data.academicYearId), parseId(data.number), range.startDate, range.endDate);
  }
}

export class AcademicWeekDto extends PeriodRange {
  constructor(public readonly semesterId: number, public readonly number: number, startDate: Date, endDate: Date) { super(startDate, endDate); }

  public static override from(input: unknown): AcademicWeekDto {
    const data = parseObject(input);
    const range = PeriodRange.from(data);
    return new AcademicWeekDto(parseId(data.semesterId), parseId(data.number), range.startDate, range.endDate);
  }
}
