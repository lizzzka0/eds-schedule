import { Controller, Get, Query } from '@nestjs/common';

import { LessonsService } from './lessons.service';
import { Lesson } from './entities/lesson.entity';
import { LessonFiltersDto } from './dto/lesson-filters.dto';
import { LessonFiltersPipe } from './pipes/lesson-filters.pipe';

@Controller('api/lessons')
export class LessonsController {
  constructor(
    private readonly lessonsService: LessonsService,
  ) {}

  @Get()
  async findAll(
    @Query(LessonFiltersPipe)
    filters: LessonFiltersDto = new LessonFiltersDto(),
  ): Promise<Lesson[]> {
    return this.lessonsService.findAll(filters);
  }
}
