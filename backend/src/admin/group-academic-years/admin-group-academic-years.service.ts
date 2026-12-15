import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { GroupAcademicYear } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service';
import type { GroupAcademicYearDto } from './dto/group-academic-year.dto';

@Injectable()
export class AdminGroupAcademicYearsService {
  constructor(private readonly prisma: PrismaService) {}

  public async findAll(): Promise<GroupAcademicYear[]> {
    return this.prisma.groupAcademicYear.findMany({
      orderBy: [{ academicYearId: 'asc' }, { studyGroupId: 'asc' }, { id: 'asc' }],
    });
  }

  private async requireEntry(tx: Prisma.TransactionClient, id: number): Promise<GroupAcademicYear> {
    const entry = await tx.groupAcademicYear.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException('Принадлежность группы к учебному году не найдена');
    return entry;
  }

  public async findOne(id: number): Promise<GroupAcademicYear> {
    return this.requireEntry(this.prisma, id);
  }

  // Проверки и изменения выполняются в одной транзакции.
  private async write<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        switch (error.code) {
          case 'P2002': throw new ConflictException('Для этой группы уже задан курс в выбранном учебном году');
          case 'P2003': throw new ConflictException('Операция запрещена из-за связанных записей');
          case 'P2025': throw new NotFoundException('Принадлежность группы к учебному году не найдена');
          case 'P2034': throw new ConflictException('Данные изменились одновременно. Обновите список и повторите операцию');
        }
      }
      throw error;
    }
  }

  public async create(dto: GroupAcademicYearDto): Promise<GroupAcademicYear> {
    return this.write(async (tx) => {
      const group = await tx.studyGroup.findUnique({ where: { id: dto.studyGroupId }, select: { isActive: true } });
      if (!group) throw new NotFoundException('Учебная группа не найдена');
      if (!group.isActive) throw new ConflictException('Нельзя назначить курс неактивной учебной группе');
      const year = await tx.academicYear.findUnique({ where: { id: dto.academicYearId }, select: { id: true } });
      if (!year) throw new NotFoundException('Учебный год не найден');
      return tx.groupAcademicYear.create({ data: {
        studyGroupId: dto.studyGroupId, academicYearId: dto.academicYearId, course: dto.course,
      } });
    });
  }

  public async update(id: number, dto: GroupAcademicYearDto): Promise<GroupAcademicYear> {
    return this.write(async (tx) => {
      const current = await this.requireEntry(tx, id);
      // Идентичность исторической записи неизменна.
      if (current.studyGroupId !== dto.studyGroupId || current.academicYearId !== dto.academicYearId) {
        throw new ConflictException('Нельзя менять группу или учебный год существующей записи');
      }
      if (current.course === dto.course) return current;
      if (await tx.lesson.count({ where: { groupAcademicYearId: id } }) > 0) {
        throw new ConflictException('Нельзя менять курс записи, с которой связаны занятия');
      }
      return tx.groupAcademicYear.update({ where: { id }, data: { course: dto.course } });
    });
  }

  public async remove(id: number): Promise<void> {
    await this.write((tx) => tx.groupAcademicYear.delete({ where: { id } }));
  }
}
