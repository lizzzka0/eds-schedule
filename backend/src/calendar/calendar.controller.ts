import {
  BadRequestException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Query,
  StreamableFile,
} from '@nestjs/common';

import { LessonsService } from '../lessons/lessons.service';

import { LessonFiltersDto } from '../lessons/dto/lesson-filters.dto';

import { LessonFiltersPipe } from '../lessons/pipes/lesson-filters.pipe';

import { ICalendarService } from './icalendar.service';

@Controller('api/calendar')
export class CalendarController {
  constructor(
    private readonly lessonsService: LessonsService,
    private readonly calendarService: ICalendarService,
  ) {}

  @Get('export')
  @Header('Cache-Control', 'no-store')
  async exportCalendar(
    @Query(LessonFiltersPipe)
    filters: LessonFiltersDto,
  ): Promise<StreamableFile> {
    if (filters.academicWeekId === undefined) {
      throw new BadRequestException(
        'Для экспорта необходимо выбрать учебную неделю',
      );
    }

    const lessons =
      await this.lessonsService.findAll(filters);

    if (lessons.length === 0) {
      throw new NotFoundException(
        'Занятия для экспорта не найдены',
      );
    }

    const calendar =
      this.calendarService.generate(lessons);

    const buffer = Buffer.from(
      calendar,
      'utf8',
    );

    const filename =
      `eds-schedule-week-${filters.academicWeekId}.ics`;

    return new StreamableFile(buffer, {
      type: 'text/calendar; charset=utf-8',
      disposition:
        `attachment; filename="${filename}"`,
      length: buffer.length,
    });
  }
}
