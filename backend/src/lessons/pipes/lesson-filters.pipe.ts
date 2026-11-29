import {
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';

import { LessonFiltersDto } from '../dto/lesson-filters.dto';

@Injectable()
export class LessonFiltersPipe
  implements PipeTransform<
    Record<string, unknown>,
    LessonFiltersDto
  >
{
  transform(
    value: Record<string, unknown>,
  ): LessonFiltersDto {
    return new LessonFiltersDto(
      this.parseId(
        value.academicWeekId,
        'academicWeekId',
      ),
      this.parseId(
        value.studyGroupId,
        'studyGroupId',
      ),
      this.parseId(
        value.teacherId,
        'teacherId',
      ),
      this.parseId(
        value.classroomId,
        'classroomId',
      ),
    );
  }

  private parseId(
    value: unknown,
    parameterName: string,
  ): number | undefined {
    if (value === undefined) {
      return undefined;
    }

    if (
      typeof value !== 'string' ||
      !/^[1-9]\d*$/.test(value)
    ) {
      throw new BadRequestException(
        `Параметр ${parameterName} должен быть положительным целым числом`,
      );
    }

    const id = Number(value);

    if (
      !Number.isSafeInteger(id) ||
      id > 2147483647
    ) {
      throw new BadRequestException(
        `Параметр ${parameterName} превышает допустимый диапазон`,
      );
    }

    return id;
  }
}
