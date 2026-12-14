import { BadRequestException } from '@nestjs/common';
import type { StudyForm } from '../../../generated/prisma/client.js';

// Единые проверки полей группы и подгруппы.
export function parsePositiveId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647) {
    throw new BadRequestException('Некорректный идентификатор');
  }
  return value;
}

export function parseRouteId(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException('Некорректный идентификатор');
  }
  return parsePositiveId(Number(value));
}

function parseObject(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new BadRequestException('Некорректные данные справочника');
  }
  return input as Record<string, unknown>;
}

function parseName(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 100) {
    throw new BadRequestException('Наименование должно содержать от 1 до 100 символов');
  }
  return value.trim();
}

function parseActive(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    throw new BadRequestException('Статус активности должен быть логическим значением');
  }
  return value;
}

function parseStudyForm(value: unknown): StudyForm {
  if (value !== 'FULL_TIME' && value !== 'PART_TIME') {
    throw new BadRequestException('Некорректная форма обучения');
  }
  return value;
}

export class StudyGroupDto {
  constructor(
    public readonly programId: number,
    public readonly name: string,
    public readonly studyForm: StudyForm,
    public readonly isActive: boolean,
  ) {}

  public static from(input: unknown): StudyGroupDto {
    const data = parseObject(input);
    return new StudyGroupDto(
      parsePositiveId(data.programId),
      parseName(data.name),
      parseStudyForm(data.studyForm),
      parseActive(data.isActive),
    );
  }
}

export class SubgroupDto {
  constructor(
    public readonly studyGroupId: number,
    public readonly name: string,
    public readonly isActive: boolean,
  ) {}

  public static from(input: unknown): SubgroupDto {
    const data = parseObject(input);
    return new SubgroupDto(
      parsePositiveId(data.studyGroupId),
      parseName(data.name),
      parseActive(data.isActive),
    );
  }
}
