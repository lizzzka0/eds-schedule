import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { AcademicYear, Semester, AcademicWeek } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service';
import { PeriodRange } from './dto/academic-period.dto';
import type { AcademicYearDto, SemesterDto, AcademicWeekDto } from './dto/academic-period.dto';

@Injectable()
export class AdminAcademicPeriodsService {
  constructor(private readonly prisma: PrismaService) {}

  // Все проверки пересечения и запись выполняются в одной сериализуемой транзакции.
  // При конфликте параллельных транзакций клиент должен обновить данные и повторить операцию.
  private async write<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        switch (error.code) {
          case 'P2002': throw new ConflictException('Название или номер периода уже существует');
          case 'P2003': throw new ConflictException('Операция запрещена из-за связанных записей');
          case 'P2025': throw new NotFoundException('Учебный период не найден');
          case 'P2034': throw new ConflictException('Данные изменились одновременно. Обновите список и повторите операцию');
        }
      }
      throw error;
    }
  }

  private ensureContained(parent: { startDate: Date; endDate: Date }, child: { startDate: Date; endDate: Date }): void {
    if (!new PeriodRange(parent.startDate, parent.endDate).contains(child)) {
      throw new ConflictException('Даты дочернего периода должны находиться в пределах родительского периода');
    }
  }

  private overlap(range: PeriodRange, id?: number) {
    return { startDate: { lte: range.endDate }, endDate: { gte: range.startDate }, ...(id === undefined ? {} : { id: { not: id } }) };
  }

  private rejectOverlap(record: unknown): void {
    if (record) throw new ConflictException('Учебные периоды пересекаются по датам');
  }

  private async year(tx: Prisma.TransactionClient, id: number): Promise<AcademicYear> {
    const record = await tx.academicYear.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Учебный год не найден');
    return record;
  }
  private async semester(tx: Prisma.TransactionClient, id: number): Promise<Semester> {
    const record = await tx.semester.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Семестр не найден');
    return record;
  }
  private async week(tx: Prisma.TransactionClient, id: number): Promise<AcademicWeek> {
    const record = await tx.academicWeek.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Учебная неделя не найдена');
    return record;
  }

  public async findYears(): Promise<AcademicYear[]> {
    return this.prisma.academicYear.findMany({ orderBy: [{ startDate: 'asc' }, { id: 'asc' }] });
  }
  public async findYear(id: number): Promise<AcademicYear> { return this.year(this.prisma, id); }
  public async createYear(dto: AcademicYearDto): Promise<AcademicYear> {
    return this.write(async (tx) => {
      this.rejectOverlap(await tx.academicYear.findFirst({ where: this.overlap(dto) }));
      return tx.academicYear.create({ data: { name: dto.name, startDate: dto.startDate, endDate: dto.endDate } });
    });
  }
  public async updateYear(id: number, dto: AcademicYearDto): Promise<AcademicYear> {
    return this.write(async (tx) => {
      await this.year(tx, id);
      this.rejectOverlap(await tx.academicYear.findFirst({ where: this.overlap(dto, id) }));
      const children = await tx.semester.findMany({ where: { academicYearId: id } });
      for (const child of children) this.ensureContained(dto, child);
      return tx.academicYear.update({ where: { id }, data: { name: dto.name, startDate: dto.startDate, endDate: dto.endDate } });
    });
  }
  public async removeYear(id: number): Promise<void> {
    await this.write((tx) => tx.academicYear.delete({ where: { id } }));
  }

  public async findSemesters(): Promise<Semester[]> {
    return this.prisma.semester.findMany({ orderBy: [{ startDate: 'asc' }, { id: 'asc' }] });
  }
  public async findSemester(id: number): Promise<Semester> { return this.semester(this.prisma, id); }
  public async createSemester(dto: SemesterDto): Promise<Semester> {
    return this.write(async (tx) => {
      this.ensureContained(await this.year(tx, dto.academicYearId), dto);
      this.rejectOverlap(await tx.semester.findFirst({ where: { academicYearId: dto.academicYearId, ...this.overlap(dto) } }));
      return tx.semester.create({ data: { academicYearId: dto.academicYearId, number: dto.number, startDate: dto.startDate, endDate: dto.endDate } });
    });
  }
  public async updateSemester(id: number, dto: SemesterDto): Promise<Semester> {
    return this.write(async (tx) => {
      const current = await this.semester(tx, id);
      if (current.academicYearId !== dto.academicYearId) throw new ConflictException('Нельзя переносить семестр в другой учебный год');
      this.ensureContained(await this.year(tx, dto.academicYearId), dto);
      this.rejectOverlap(await tx.semester.findFirst({ where: { academicYearId: dto.academicYearId, ...this.overlap(dto, id) } }));
      const children = await tx.academicWeek.findMany({ where: { semesterId: id } });
      for (const child of children) this.ensureContained(dto, child);
      return tx.semester.update({ where: { id }, data: { number: dto.number, startDate: dto.startDate, endDate: dto.endDate } });
    });
  }
  public async removeSemester(id: number): Promise<void> {
    await this.write((tx) => tx.semester.delete({ where: { id } }));
  }

  public async findWeeks(): Promise<AcademicWeek[]> {
    return this.prisma.academicWeek.findMany({ orderBy: [{ startDate: 'asc' }, { id: 'asc' }] });
  }
  public async findWeek(id: number): Promise<AcademicWeek> { return this.week(this.prisma, id); }
  public async createWeek(dto: AcademicWeekDto): Promise<AcademicWeek> {
    return this.write(async (tx) => {
      this.ensureContained(await this.semester(tx, dto.semesterId), dto);
      this.rejectOverlap(await tx.academicWeek.findFirst({ where: { semesterId: dto.semesterId, ...this.overlap(dto) } }));
      return tx.academicWeek.create({ data: { semesterId: dto.semesterId, number: dto.number, startDate: dto.startDate, endDate: dto.endDate } });
    });
  }
  public async updateWeek(id: number, dto: AcademicWeekDto): Promise<AcademicWeek> {
    return this.write(async (tx) => {
      const current = await this.week(tx, id);
      if (current.semesterId !== dto.semesterId) throw new ConflictException('Нельзя переносить неделю в другой семестр');
      this.ensureContained(await this.semester(tx, dto.semesterId), dto);
      const changed = current.number !== dto.number || current.startDate.getTime() !== dto.startDate.getTime() || current.endDate.getTime() !== dto.endDate.getTime();
      if (changed && await tx.schedule.count({ where: { academicWeekId: id } }) > 0) {
        throw new ConflictException('Нельзя изменять номер и даты недели, для которой уже создано расписание');
      }
      this.rejectOverlap(await tx.academicWeek.findFirst({ where: { semesterId: dto.semesterId, ...this.overlap(dto, id) } }));
      return tx.academicWeek.update({ where: { id }, data: { number: dto.number, startDate: dto.startDate, endDate: dto.endDate } });
    });
  }
  public async removeWeek(id: number): Promise<void> {
    await this.write((tx) => tx.academicWeek.delete({ where: { id } }));
  }
}
