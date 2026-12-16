import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { Lesson, AcademicWeek, Semester, GroupAcademicYear, StudyGroup, Subgroup, Teacher, Discipline, Classroom } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service';
import type { AdminLessonDto } from './dto/admin-lesson.dto';
import { findLessonConflicts } from './lesson-conflicts';
import type { LessonConflict } from './lesson-conflicts';

export interface LessonEditorContext {
  scheduleId: number; startDate: string; endDate: string;
  groups: (GroupAcademicYear & { studyGroup: Pick<StudyGroup, 'id' | 'name' | 'isActive'> })[];
  subgroups: Subgroup[]; teachers: Teacher[]; disciplines: Discipline[]; classrooms: Classroom[]; lessons: Lesson[];
  conflicts: LessonConflict[];
}

@Injectable()
export class AdminLessonsService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireDraft(tx: Prisma.TransactionClient, scheduleId: number) {
    const schedule = await tx.schedule.findUnique({ where: { id: scheduleId }, include: { academicWeek: { include: { semester: true } } } });
    if (!schedule) throw new NotFoundException('Версия расписания не найдена');
    if (schedule.status !== 'DRAFT') throw new ConflictException('Изменять занятия можно только в черновике');
    return schedule.academicWeek;
  }
  private async requireLesson(tx: Prisma.TransactionClient, scheduleId: number, lessonId: number): Promise<void> {
    if (!await tx.lesson.findFirst({ where: { id: lessonId, scheduleId }, select: { id: true } })) throw new NotFoundException('Занятие в выбранной версии не найдено');
  }
  private async validate(tx: Prisma.TransactionClient, week: AcademicWeek & { semester: Semester }, dto: AdminLessonDto): Promise<void> {
    if (dto.lessonDate < week.startDate || dto.lessonDate > week.endDate) throw new ConflictException('Дата занятия должна входить в учебную неделю');
    const group = await tx.groupAcademicYear.findUnique({ where: { id: dto.groupAcademicYearId }, include: { studyGroup: true } });
    if (!group) throw new NotFoundException('Группа в учебном году не найдена');
    if (group.academicYearId !== week.semester.academicYearId || !group.studyGroup.isActive) throw new ConflictException('Группа должна быть активна и относиться к учебному году расписания');
    if (dto.subgroupId !== null) {
      const subgroup = await tx.subgroup.findUnique({ where: { id: dto.subgroupId } });
      if (!subgroup) throw new NotFoundException('Подгруппа не найдена');
      if (subgroup.studyGroupId !== group.studyGroupId || !subgroup.isActive) throw new ConflictException('Подгруппа должна быть активна и принадлежать выбранной группе');
    }
    const teacher = await tx.teacher.findUnique({ where: { id: dto.teacherId } });
    if (!teacher) throw new NotFoundException('Преподаватель не найден');
    if (!teacher.isActive) throw new ConflictException('Преподаватель неактивен');
    const discipline = await tx.discipline.findUnique({ where: { id: dto.disciplineId } });
    if (!discipline) throw new NotFoundException('Дисциплина не найдена');
    if (!discipline.isActive) throw new ConflictException('Дисциплина неактивна');
    if (dto.classroomId !== null) {
      const classroom = await tx.classroom.findUnique({ where: { id: dto.classroomId } });
      if (!classroom) throw new NotFoundException('Аудитория не найдена');
      if (!classroom.isActive) throw new ConflictException('Аудитория неактивна');
    }
  }
  private data(dto: AdminLessonDto) {
    return { groupAcademicYearId: dto.groupAcademicYearId, subgroupId: dto.subgroupId, teacherId: dto.teacherId, disciplineId: dto.disciplineId, classroomId: dto.classroomId, lessonDate: dto.lessonDate, startTime: dto.startTime, endTime: dto.endTime, lessonType: dto.lessonType };
  }
  private async write<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try { return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); }
    catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') throw new NotFoundException('Запись больше не существует');
        if (error.code === 'P2003' || error.code === 'P2002' || error.code === 'P2034') throw new ConflictException('Связанные данные изменились. Обновите редактор');
      }
      throw error;
    }
  }
  // Контекст редактирования не выдаёт записи других учебных годов и секреты пользователей.
  public async findContext(scheduleId: number): Promise<LessonEditorContext> {
    return this.prisma.$transaction(async (tx) => {
      const week = await this.requireDraft(tx, scheduleId);
      const groups = await tx.groupAcademicYear.findMany({ where: { academicYearId: week.semester.academicYearId }, include: { studyGroup: { select: { id: true, name: true, isActive: true } } }, orderBy: { id: 'asc' } });
      const subgroups = await tx.subgroup.findMany({ where: { studyGroupId: { in: groups.map((group) => group.studyGroupId) } }, orderBy: [{ name: 'asc' }, { id: 'asc' }] });
      const teachers = await tx.teacher.findMany({ orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }] });
      const disciplines = await tx.discipline.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
      const classrooms = await tx.classroom.findMany({ orderBy: [{ number: 'asc' }, { id: 'asc' }] });
      const lessons = await tx.lesson.findMany({ where: { scheduleId }, orderBy: [{ lessonDate: 'asc' }, { startTime: 'asc' }, { id: 'asc' }] });
      return { scheduleId, startDate: week.startDate.toISOString().slice(0, 10), endDate: week.endDate.toISOString().slice(0, 10), groups, subgroups, teachers, disciplines, classrooms, lessons, conflicts: findLessonConflicts(lessons) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  public async create(scheduleId: number, dto: AdminLessonDto): Promise<Lesson> {
    return this.write(async (tx) => {
      const week = await this.requireDraft(tx, scheduleId); await this.validate(tx, week, dto);
      return tx.lesson.create({ data: { scheduleId, ...this.data(dto) } });
    });
  }
  public async update(scheduleId: number, lessonId: number, dto: AdminLessonDto): Promise<Lesson> {
    return this.write(async (tx) => {
      const week = await this.requireDraft(tx, scheduleId); await this.requireLesson(tx, scheduleId, lessonId); await this.validate(tx, week, dto);
      return tx.lesson.update({ where: { id: lessonId }, data: this.data(dto) });
    });
  }
  public async remove(scheduleId: number, lessonId: number): Promise<void> {
    await this.write(async (tx) => { await this.requireDraft(tx, scheduleId); await this.requireLesson(tx, scheduleId, lessonId); await tx.lesson.delete({ where: { id: lessonId } }); });
  }
}
