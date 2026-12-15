import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service';
import { AdminStudyGroupsService } from './admin-study-groups.service';
import { StudyGroupDto, SubgroupDto } from './dto/study-group.dto';

const groupDto = new StudyGroupDto(1, 'Т-1', 'FULL_TIME', true);
const subgroupDto = new SubgroupDto(2, 'А', true);
const group = { id: 2, programId: groupDto.programId, name: groupDto.name, studyForm: groupDto.studyForm, isActive: groupDto.isActive };
const subgroup = { id: 3, studyGroupId: subgroupDto.studyGroupId, name: subgroupDto.name, isActive: subgroupDto.isActive };
const model = () => ({ findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() });
const prismaMock = { studyGroup: model(), subgroup: model(), educationalProgram: { findUnique: jest.fn() } };
const service = new AdminStudyGroupsService(prismaMock as unknown as PrismaService);
function dbError(code: string) { return new Prisma.PrismaClientKnownRequestError('test', { code, clientVersion: 'test' }); }

describe('AdminStudyGroupsService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.educationalProgram.findUnique.mockResolvedValue({ id: 1 });
    prismaMock.studyGroup.findUnique.mockResolvedValue(group);
    prismaMock.subgroup.findUnique.mockResolvedValue(subgroup);
  });
  it('BE-343: получает группы с сортировкой', async () => {
    prismaMock.studyGroup.findMany.mockResolvedValue([group]);
    await expect(service.findGroups()).resolves.toEqual([group]);
    expect(prismaMock.studyGroup.findMany).toHaveBeenCalledWith({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
  });

  it('BE-344: получает группу по ID', async () => {
    await expect(service.findGroup(2)).resolves.toEqual(group);
    expect(prismaMock.studyGroup.findUnique).toHaveBeenCalledWith({ where: { id: 2 } });
  });

  it('BE-345: возвращает 404 для отсутствующей группы', async () => {
    prismaMock.studyGroup.findUnique.mockResolvedValue(null);
    await expect(service.findGroup(2)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-346: создаёт группу', async () => {
    prismaMock.studyGroup.create.mockResolvedValue(group);
    await expect(service.createGroup(groupDto)).resolves.toEqual(group);
    expect(prismaMock.studyGroup.create).toHaveBeenCalledWith({ data: { programId: groupDto.programId, name: groupDto.name, studyForm: groupDto.studyForm, isActive: groupDto.isActive } });
  });

  it('BE-347: не создаёт группу без существующей программы', async () => {
    prismaMock.educationalProgram.findUnique.mockResolvedValue(null);
    await expect(service.createGroup(groupDto)).rejects.toBeInstanceOf(NotFoundException);
    expect(prismaMock.studyGroup.create).not.toHaveBeenCalled();
  });

  it('BE-348: редактирует и деактивирует группу', async () => {
    const dto = new StudyGroupDto(1, 'Т-2', 'PART_TIME', false);
    prismaMock.studyGroup.update.mockResolvedValue({ id: 2, programId: dto.programId, name: dto.name, studyForm: dto.studyForm, isActive: dto.isActive });
    await expect(service.updateGroup(2, dto)).resolves.toEqual({ id: 2, programId: dto.programId, name: dto.name, studyForm: dto.studyForm, isActive: dto.isActive });
    expect(prismaMock.studyGroup.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { programId: dto.programId, name: dto.name, studyForm: dto.studyForm, isActive: dto.isActive } });
  });

  it('BE-349: отклоняет обновление без существующей программы', async () => {
    prismaMock.educationalProgram.findUnique.mockResolvedValue(null);
    await expect(service.updateGroup(2, groupDto)).rejects.toBeInstanceOf(NotFoundException);
    expect(prismaMock.studyGroup.update).not.toHaveBeenCalled();
  });

  it('BE-350: удаляет свободную группу', async () => {
    await expect(service.removeGroup(2)).resolves.toBeUndefined();
    expect(prismaMock.studyGroup.delete).toHaveBeenCalledWith({ where: { id: 2 } });
  });

  it('BE-351: запрещает удаление связанной группы', async () => {
    prismaMock.studyGroup.delete.mockRejectedValue(dbError('P2003'));
    await expect(service.removeGroup(2)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-352: обрабатывает отсутствие удаляемой группы', async () => {
    prismaMock.studyGroup.delete.mockRejectedValue(dbError('P2025'));
    await expect(service.removeGroup(2)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-353: получает подгруппы с сортировкой', async () => {
    prismaMock.subgroup.findMany.mockResolvedValue([subgroup]);
    await expect(service.findSubgroups()).resolves.toEqual([subgroup]);
    expect(prismaMock.subgroup.findMany).toHaveBeenCalledWith({ orderBy: [{ studyGroupId: 'asc' }, { name: 'asc' }, { id: 'asc' }] });
  });

  it('BE-354: получает подгруппу по ID', async () => {
    await expect(service.findSubgroup(3)).resolves.toEqual(subgroup);
    expect(prismaMock.subgroup.findUnique).toHaveBeenCalledWith({ where: { id: 3 } });
  });

  it('BE-355: обрабатывает отсутствие подгруппы', async () => {
    prismaMock.subgroup.findUnique.mockResolvedValue(null);
    await expect(service.findSubgroup(3)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-356: создаёт подгруппу в существующей группе', async () => {
    prismaMock.subgroup.create.mockResolvedValue(subgroup);
    await expect(service.createSubgroup(subgroupDto)).resolves.toEqual(subgroup);
    expect(prismaMock.subgroup.create).toHaveBeenCalledWith({ data: { studyGroupId: subgroupDto.studyGroupId, name: subgroupDto.name, isActive: subgroupDto.isActive } });
  });

  it('BE-357: не создаёт подгруппу без родителя', async () => {
    prismaMock.studyGroup.findUnique.mockResolvedValue(null);
    await expect(service.createSubgroup(subgroupDto)).rejects.toBeInstanceOf(NotFoundException);
    expect(prismaMock.subgroup.create).not.toHaveBeenCalled();
  });

  it('BE-358: обрабатывает дублирование подгруппы', async () => {
    prismaMock.subgroup.create.mockRejectedValue(dbError('P2002'));
    await expect(service.createSubgroup(subgroupDto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-359: изменяет наименование и активность подгруппы', async () => {
    const dto = new SubgroupDto(2, 'Б', false);
    prismaMock.subgroup.update.mockResolvedValue({ id: 3, studyGroupId: dto.studyGroupId, name: dto.name, isActive: dto.isActive });
    await expect(service.updateSubgroup(3, dto)).resolves.toEqual({ id: 3, studyGroupId: dto.studyGroupId, name: dto.name, isActive: dto.isActive });
    expect(prismaMock.subgroup.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { name: 'Б', isActive: false } });
  });

  it('BE-360: запрещает перенос подгруппы', async () => {
    await expect(service.updateSubgroup(3, new SubgroupDto(9, 'А', true))).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.subgroup.update).not.toHaveBeenCalled();
  });

  it('BE-361: удаляет свободную подгруппу', async () => {
    await expect(service.removeSubgroup(3)).resolves.toBeUndefined();
    expect(prismaMock.subgroup.delete).toHaveBeenCalledWith({ where: { id: 3 } });
  });

  it('BE-362: запрещает удаление подгруппы с занятиями', async () => {
    prismaMock.subgroup.delete.mockRejectedValue(dbError('P2003'));
    await expect(service.removeSubgroup(3)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-363: обрабатывает отсутствие удаляемой подгруппы', async () => {
    prismaMock.subgroup.delete.mockRejectedValue(dbError('P2025'));
    await expect(service.removeSubgroup(3)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-364: передаёт непредвиденную ошибку', async () => {
    const error = new Error('test');
    prismaMock.studyGroup.create.mockRejectedValue(error);
    await expect(service.createGroup(groupDto)).rejects.toBe(error);
  });

});
