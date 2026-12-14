import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { StudyGroup, Subgroup } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service';
import type { StudyGroupDto, SubgroupDto } from './dto/study-group.dto';

@Injectable()
export class AdminStudyGroupsService {
  constructor(private readonly prisma: PrismaService) {}

  public async findGroups(): Promise<StudyGroup[]> {
    return this.prisma.studyGroup.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
  }

  public async findGroup(id: number): Promise<StudyGroup> {
    const group = await this.prisma.studyGroup.findUnique({ where: { id } });
    if (!group) throw new NotFoundException('Учебная группа не найдена');
    return group;
  }

  public async createGroup(dto: StudyGroupDto): Promise<StudyGroup> {
    await this.ensureProgram(dto.programId);
    try {
      return await this.prisma.studyGroup.create({ data: {
        programId: dto.programId, name: dto.name, studyForm: dto.studyForm, isActive: dto.isActive,
      } });
    } catch (error) { this.handleWriteError(error, 'group'); }
  }

  public async updateGroup(id: number, dto: StudyGroupDto): Promise<StudyGroup> {
    await this.findGroup(id);
    await this.ensureProgram(dto.programId);
    try {
      return await this.prisma.studyGroup.update({ where: { id }, data: {
        programId: dto.programId, name: dto.name, studyForm: dto.studyForm, isActive: dto.isActive,
      } });
    } catch (error) { this.handleWriteError(error, 'group'); }
  }

  public async removeGroup(id: number): Promise<void> {
    try { await this.prisma.studyGroup.delete({ where: { id } }); }
    catch (error) { this.handleWriteError(error, 'group'); }
  }

  public async findSubgroups(): Promise<Subgroup[]> {
    return this.prisma.subgroup.findMany({ orderBy: [{ studyGroupId: 'asc' }, { name: 'asc' }, { id: 'asc' }] });
  }

  public async findSubgroup(id: number): Promise<Subgroup> {
    const subgroup = await this.prisma.subgroup.findUnique({ where: { id } });
    if (!subgroup) throw new NotFoundException('Подгруппа не найдена');
    return subgroup;
  }

  public async createSubgroup(dto: SubgroupDto): Promise<Subgroup> {
    await this.findGroup(dto.studyGroupId);
    try {
      return await this.prisma.subgroup.create({ data: {
        studyGroupId: dto.studyGroupId, name: dto.name, isActive: dto.isActive,
      } });
    } catch (error) { this.handleWriteError(error, 'subgroup'); }
  }

  public async updateSubgroup(id: number, dto: SubgroupDto): Promise<Subgroup> {
    const subgroup = await this.findSubgroup(id);
    // Родительская группа неизменна: перенос нарушил бы принадлежность старых занятий.
    if (subgroup.studyGroupId !== dto.studyGroupId) {
      throw new ConflictException('Нельзя перенести существующую подгруппу в другую учебную группу');
    }
    try {
      return await this.prisma.subgroup.update({ where: { id }, data: {
        name: dto.name, isActive: dto.isActive,
      } });
    } catch (error) { this.handleWriteError(error, 'subgroup'); }
  }

  public async removeSubgroup(id: number): Promise<void> {
    try { await this.prisma.subgroup.delete({ where: { id } }); }
    catch (error) { this.handleWriteError(error, 'subgroup'); }
  }

  private async ensureProgram(id: number): Promise<void> {
    const program = await this.prisma.educationalProgram.findUnique({ where: { id }, select: { id: true } });
    if (!program) throw new NotFoundException('Образовательная программа не найдена');
  }

  private handleWriteError(error: unknown, kind: 'group' | 'subgroup'): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002': throw new ConflictException(kind === 'subgroup'
          ? 'Подгруппа с таким наименованием уже существует в учебной группе' : 'Конфликт уникальности учебной группы');
        case 'P2003': throw new ConflictException('Операция запрещена из-за связанных записей');
        case 'P2025': throw new NotFoundException(kind === 'group' ? 'Учебная группа не найдена' : 'Подгруппа не найдена');
      }
    }
    throw error;
  }
}
