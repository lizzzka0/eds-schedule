import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { LessonsModule } from './lessons/lessons.module';
import { PrismaModule } from './prisma/prisma.module';
import { AcademicWeeksModule } from './academic-weeks/academic-weeks.module';
import { CatalogsModule } from './catalogs/catalogs.module';
import { CalendarModule } from './calendar/calendar.module';
import { AuthModule } from './auth/auth.module';

import {
  AdminClassroomsModule,
} from './admin/classrooms/admin-classrooms.module';

import {
  AdminDisciplinesModule,
} from './admin/disciplines/admin-disciplines.module';

import {
  AdminTeachersModule,
} from './admin/teachers/admin-teachers.module';

import {
  AdminEducationalProgramsModule,
} from './admin/educational-programs/admin-educational-programs.module';

import { AdminStudyGroupsModule } from './admin/study-groups/admin-study-groups.module';
import { AdminAcademicPeriodsModule } from './admin/academic-periods/admin-academic-periods.module';
import { AdminGroupAcademicYearsModule } from './admin/group-academic-years/admin-group-academic-years.module';
import { AdminSchedulesModule } from './admin/schedules/admin-schedules.module';
import { AdminLessonsModule } from './admin/lessons/admin-lessons.module';

@Module({
  imports: [
    LessonsModule,
    PrismaModule,
    AcademicWeeksModule,
    CatalogsModule,
    CalendarModule,
    AuthModule,
    AdminClassroomsModule,
    AdminDisciplinesModule,
    AdminTeachersModule,
    AdminEducationalProgramsModule,
    AdminStudyGroupsModule,
    AdminAcademicPeriodsModule,
    AdminGroupAcademicYearsModule,
    AdminSchedulesModule,
    AdminLessonsModule,
  ],

  controllers: [
    AppController,
  ],

  providers: [
    AppService,
  ],
})
export class AppModule {}