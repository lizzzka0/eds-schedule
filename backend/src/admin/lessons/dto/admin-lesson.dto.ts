import { BadRequestException } from '@nestjs/common';
import type { LessonType } from '../../../generated/prisma/client.js';

function id(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647) throw new BadRequestException(`${label}: требуется положительное целое число`);
  return value;
}
function optionalId(value: unknown, label: string): number | null { return value === null ? null : id(value, label); }
function date(value: unknown): Date {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException('Дата должна иметь формат ГГГГ-ММ-ДД');
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new BadRequestException('Некорректная календарная дата');
  return parsed;
}
function time(value: unknown): Date {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new BadRequestException('Время должно иметь формат ЧЧ:ММ');
  return new Date(`1970-01-01T${value}:00Z`);
}
function lessonType(value: unknown): LessonType {
  switch (value) {
    case 'LECTURE': case 'SEMINAR': case 'PRACTICAL': case 'CONSULTATION': case 'EXAM': case 'CREDIT': return value;
    default: throw new BadRequestException('Некорректный вид занятия');
  }
}
export class AdminLessonDto {
  constructor(
    public readonly groupAcademicYearId: number,
    public readonly subgroupId: number | null,
    public readonly teacherId: number,
    public readonly disciplineId: number,
    public readonly classroomId: number | null,
    public readonly lessonDate: Date,
    public readonly startTime: Date,
    public readonly endTime: Date,
    public readonly lessonType: LessonType,
  ) {}
  public static from(input: unknown): AdminLessonDto {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Некорректные данные занятия');
    const data = input as Record<string, unknown>;
    const start = time(data.startTime); const end = time(data.endTime);
    if (start >= end) throw new BadRequestException('Время окончания должно быть позднее начала');
    return new AdminLessonDto(id(data.groupAcademicYearId, 'Группа в учебном году'), optionalId(data.subgroupId, 'Подгруппа'), id(data.teacherId, 'Преподаватель'), id(data.disciplineId, 'Дисциплина'), optionalId(data.classroomId, 'Аудитория'), date(data.lessonDate), start, end, lessonType(data.lessonType));
  }
  public static routeId(value: string): number {
    if (!/^[1-9]\d*$/.test(value)) throw new BadRequestException('Некорректный идентификатор');
    return id(Number(value), 'Идентификатор');
  }
}
