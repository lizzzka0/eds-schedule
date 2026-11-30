import { Module } from '@nestjs/common';

import { LessonsModule } from '../lessons/lessons.module';
import { CalendarController } from './calendar.controller';
import { ICalendarService } from './icalendar.service';

@Module({
  imports: [LessonsModule],
  controllers: [CalendarController],
  providers: [ICalendarService],
})
export class CalendarModule {}
