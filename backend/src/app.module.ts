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
  ],

  controllers: [
    AppController,
  ],

  providers: [
    AppService,
  ],
})
export class AppModule {}