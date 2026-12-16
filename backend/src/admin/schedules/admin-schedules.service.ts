import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service';
import { findLessonConflicts } from '../lessons/lesson-conflicts';
import type { AdminScheduleDto } from './dto/admin-schedule.dto';

// Одинаковый контракт метаданных для списка, просмотра и создания версии.
const summarySelect = {
  id: true, academicWeekId: true, version: true, status: true,
  createdAt: true, publishedAt: true, createdById: true, publishedById: true,
  _count: { select: { lessons: true } },
} satisfies Prisma.ScheduleSelect;

const detailSelect = {
  ...summarySelect,
  lessons: {
    orderBy: [{ lessonDate: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
    select: {
      id: true, lessonDate: true, startTime: true, endTime: true, lessonType: true,
      discipline: { select: { name: true } },
      teacher: { select: { lastName: true, firstName: true, middleName: true } },
      classroom: { select: { number: true } },
      subgroup: { select: { name: true } },
      groupAcademicYear: { select: { course: true, studyGroup: { select: { name: true } } } },
    },
  },
} satisfies Prisma.ScheduleSelect;

export type ScheduleSummary = Prisma.ScheduleGetPayload<{ select: typeof summarySelect }>;
export type ScheduleDetail = Prisma.ScheduleGetPayload<{ select: typeof detailSelect }>;

@Injectable()
export class AdminSchedulesService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireWeek(tx: Prisma.TransactionClient, id: number): Promise<void> {
    if (!await tx.academicWeek.findUnique({ where: { id }, select: { id: true } })) {
      throw new NotFoundException('Учебная неделя не найдена');
    }
  }

  public async findAll(academicWeekId: number): Promise<ScheduleSummary[]> {
    await this.requireWeek(this.prisma, academicWeekId);
    return this.prisma.schedule.findMany({ where: { academicWeekId }, orderBy: [{ version: 'desc' }, { id: 'desc' }], select: summarySelect });
  }

  public async findOne(id: number): Promise<ScheduleDetail> {
    const schedule = await this.prisma.schedule.findUnique({ where: { id }, select: detailSelect });
    if (!schedule) throw new NotFoundException('Версия расписания не найдена');
    return schedule;
  }

  public async publish(id: number, userId: number): Promise<ScheduleSummary> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const draft = await tx.schedule.findUnique({ where: { id }, include: { academicWeek: { include: { semester: { select: { academicYearId: true } } } } } });
        if (!draft) throw new NotFoundException('Версия расписания не найдена');
        if (draft.status !== 'DRAFT') throw new ConflictException('Публиковать можно только черновик');
        const lessons = await tx.lesson.findMany({ where: { scheduleId: id }, include: { groupAcademicYear: { include: { studyGroup: true } }, subgroup: true, teacher: true, discipline: true, classroom: true } });
        if (!lessons.length) throw new ConflictException('Черновик не содержит занятий');
        if (findLessonConflicts(lessons).length) throw new ConflictException('Устраните конфликты расписания перед публикацией');
        // Справочники могли измениться после сохранения или копирования черновика.
        const week = draft.academicWeek;
        for (const lesson of lessons) {
          if (lesson.lessonDate < week.startDate || lesson.lessonDate > week.endDate || lesson.startTime >= lesson.endTime) {
            throw new ConflictException('Проверьте даты и время занятий перед публикацией');
          }
          if (lesson.groupAcademicYear.academicYearId !== week.semester.academicYearId || !lesson.groupAcademicYear.studyGroup.isActive || !lesson.teacher.isActive || !lesson.discipline.isActive || (lesson.subgroup && (!lesson.subgroup.isActive || lesson.subgroup.studyGroupId !== lesson.groupAcademicYear.studyGroupId)) || (lesson.classroom && !lesson.classroom.isActive)) {
            throw new ConflictException('В черновике есть неактивные или некорректные справочные данные');
          }
        }
        await tx.schedule.updateMany({ where: { academicWeekId: draft.academicWeekId, status: 'PUBLISHED' }, data: { status: 'ARCHIVED' } });
        return tx.schedule.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: new Date(), publishedById: userId }, select: summarySelect });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002', 'P2003', 'P2025'].includes(error.code)) throw new ConflictException('Данные изменились. Обновите расписание');
      throw error;
    }
  }

  // Удаление черновика не затрагивает действующую публикацию.
  public async removeDraft(id: number): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const draft = await tx.schedule.findUnique({ where: { id }, select: { status: true } });
        if (!draft) throw new NotFoundException('Версия расписания не найдена');
        if (draft.status !== 'DRAFT') throw new ConflictException('Отменить можно только черновик');
        await tx.lesson.deleteMany({ where: { scheduleId: id } });
        await tx.schedule.delete({ where: { id } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2003', 'P2025'].includes(error.code)) throw new ConflictException('Данные изменились. Обновите расписание');
      throw error;
    }
  }

  // Дата окончания включительна; текущий день определяется по времени семинарии (UTC+5).
  public async clearPastWeek(academicWeekId: number): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const week = await tx.academicWeek.findUnique({ where: { id: academicWeekId }, select: { endDate: true } });
        if (!week) throw new NotFoundException('Учебная неделя не найдена');
        const today = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
        if (week.endDate.toISOString().slice(0, 10) >= today) throw new ConflictException('Удалять расписание можно только за завершившуюся неделю');
        const rows = await tx.schedule.findMany({ where: { academicWeekId }, select: { id: true } });
        const ids = rows.map((row) => row.id);
        if (!ids.length) return;
        await tx.lesson.deleteMany({ where: { scheduleId: { in: ids } } });
        await tx.schedule.deleteMany({ where: { academicWeekId, id: { in: ids } } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2003', 'P2025'].includes(error.code)) throw new ConflictException('Данные изменились. Обновите расписание');
      throw error;
    }
  }

  // Копирование только действующей публикации в свободную неделю того же семестра.
  public async copyWeek(sourceWeekId: number, targetWeekId: number, userId: number): Promise<ScheduleSummary> {
    if (sourceWeekId === targetWeekId) throw new ConflictException('Выберите другую учебную неделю');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const sourceWeek = await tx.academicWeek.findUnique({ where: { id: sourceWeekId }, include: { semester: { select: { academicYearId: true } } } });
        const targetWeek = await tx.academicWeek.findUnique({ where: { id: targetWeekId } });
        if (!sourceWeek || !targetWeek) throw new NotFoundException('Учебная неделя не найдена');
        if (sourceWeek.semesterId !== targetWeek.semesterId) throw new ConflictException('Копирование доступно только в пределах одного семестра');
        const occupied = await tx.schedule.findFirst({ where: { academicWeekId: targetWeekId, status: { in: ['DRAFT', 'PUBLISHED'] } }, select: { id: true } });
        if (occupied) throw new ConflictException('В целевой неделе уже есть черновик или публикация');
        const source = await tx.schedule.findFirst({ where: { academicWeekId: sourceWeekId, status: 'PUBLISHED' }, include: { lessons: { include: { groupAcademicYear: { include: { studyGroup: true } }, subgroup: true, teacher: true, discipline: true, classroom: true } } } });
        if (!source?.lessons.length) throw new ConflictException('В исходной неделе нет опубликованных занятий');
        const shift = targetWeek.startDate.getTime() - sourceWeek.startDate.getTime();
        // Сначала проверяем весь набор, затем создаём версию и занятия одной транзакцией.
        const lessons = source.lessons.map((lesson) => {
          const lessonDate = new Date(lesson.lessonDate.getTime() + shift);
          if (lesson.lessonDate < sourceWeek.startDate || lesson.lessonDate > sourceWeek.endDate || lessonDate < targetWeek.startDate || lessonDate > targetWeek.endDate) throw new ConflictException('Не все занятия помещаются в границы целевой недели');
          if (lesson.groupAcademicYear.academicYearId !== sourceWeek.semester.academicYearId || !lesson.groupAcademicYear.studyGroup.isActive || !lesson.teacher.isActive || !lesson.discipline.isActive || (lesson.subgroup && (!lesson.subgroup.isActive || lesson.subgroup.studyGroupId !== lesson.groupAcademicYear.studyGroupId)) || (lesson.classroom && !lesson.classroom.isActive)) throw new ConflictException('В исходном расписании есть неактивные или некорректные справочные данные');
          return { groupAcademicYearId: lesson.groupAcademicYearId, subgroupId: lesson.subgroupId, teacherId: lesson.teacherId, disciplineId: lesson.disciplineId, classroomId: lesson.classroomId, lessonDate, startTime: lesson.startTime, endTime: lesson.endTime, lessonType: lesson.lessonType };
        });
        const latest = await tx.schedule.findFirst({ where: { academicWeekId: targetWeekId }, orderBy: { version: 'desc' }, select: { version: true } });
        const version = (latest?.version ?? 0) + 1;
        if (version > 2147483647) throw new ConflictException('Достигнут предел номера версии');
        const created = await tx.schedule.create({ data: { academicWeekId: targetWeekId, version, status: 'DRAFT', createdById: userId }, select: summarySelect });
        await tx.lesson.createMany({ data: lessons.map((lesson) => ({ ...lesson, scheduleId: created.id })) });
        return tx.schedule.findUniqueOrThrow({ where: { id: created.id }, select: summarySelect });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002', 'P2003', 'P2025'].includes(error.code)) throw new ConflictException('Данные изменились. Обновите расписание');
      throw error;
    }
  }

  public async create(dto: AdminScheduleDto, userId: number): Promise<ScheduleSummary> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.requireWeek(tx, dto.academicWeekId);
        const draft = await tx.schedule.findFirst({ where: { academicWeekId: dto.academicWeekId, status: 'DRAFT' }, select: { id: true } });
        if (draft) throw new ConflictException('Для выбранной недели уже существует черновик');
        const latest = await tx.schedule.findFirst({ where: { academicWeekId: dto.academicWeekId }, orderBy: { version: 'desc' }, select: { version: true } });
        const version = (latest?.version ?? 0) + 1;
        if (version > 2147483647) throw new ConflictException('Достигнут предел номера версии');
        // Автор определяется только по действующему сеансу. Публикация здесь невозможна.
        const published = await tx.schedule.findFirst({ where: { academicWeekId: dto.academicWeekId, status: 'PUBLISHED' }, include: { lessons: true } });
        const created = await tx.schedule.create({ data: { academicWeekId: dto.academicWeekId, version, status: 'DRAFT', createdById: userId }, select: summarySelect });
        if (published?.lessons.length) {
          await tx.lesson.createMany({ data: published.lessons.map((lesson) => ({ scheduleId: created.id, groupAcademicYearId: lesson.groupAcademicYearId, subgroupId: lesson.subgroupId, teacherId: lesson.teacherId, disciplineId: lesson.disciplineId, classroomId: lesson.classroomId, lessonDate: lesson.lessonDate, startTime: lesson.startTime, endTime: lesson.endTime, lessonType: lesson.lessonType })) });
          return tx.schedule.findUniqueOrThrow({ where: { id: created.id }, select: summarySelect });
        }
        return created;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002' || error.code === 'P2034') throw new ConflictException('Версии изменились одновременно. Обновите список');
        if (error.code === 'P2003') throw new ConflictException('Учебная неделя или пользователь больше недоступны');
      }
      throw error;
    }
  }
}
