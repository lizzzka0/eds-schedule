import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from '@nestjs/common';
import type { Lesson } from '../../generated/prisma/client.js';
import { AuthGuard } from '../../auth/guards/auth.guard';
import { CsrfGuard } from '../../auth/guards/csrf.guard';
import { AdminLessonDto } from './dto/admin-lesson.dto';
import { AdminLessonsService } from './admin-lessons.service';
import type { LessonEditorContext } from './admin-lessons.service';

@Controller('api/admin/schedules/:scheduleId/lessons')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminLessonsController {
  constructor(private readonly service: AdminLessonsService) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  public async findContext(@Param('scheduleId') scheduleId: string): Promise<LessonEditorContext> { return this.service.findContext(AdminLessonDto.routeId(scheduleId)); }
  @Post()
  @Header('Cache-Control', 'no-store')
  public async create(@Param('scheduleId') scheduleId: string, @Body() body: unknown): Promise<Lesson> { return this.service.create(AdminLessonDto.routeId(scheduleId), AdminLessonDto.from(body)); }
  @Put(':lessonId')
  @Header('Cache-Control', 'no-store')
  public async update(@Param('scheduleId') scheduleId: string, @Param('lessonId') lessonId: string, @Body() body: unknown): Promise<Lesson> { return this.service.update(AdminLessonDto.routeId(scheduleId), AdminLessonDto.routeId(lessonId), AdminLessonDto.from(body)); }
  @Delete(':lessonId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async remove(@Param('scheduleId') scheduleId: string, @Param('lessonId') lessonId: string): Promise<void> { await this.service.remove(AdminLessonDto.routeId(scheduleId), AdminLessonDto.routeId(lessonId)); }
}
