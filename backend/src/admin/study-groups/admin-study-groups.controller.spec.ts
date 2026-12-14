import { BadRequestException } from '@nestjs/common';
import { AdminStudyGroupsController } from './admin-study-groups.controller';
import type { AdminStudyGroupsService } from './admin-study-groups.service';
import { StudyGroupDto, SubgroupDto } from './dto/study-group.dto';

const group = { programId: 1, name: 'Т-1', studyForm: 'FULL_TIME', isActive: true };
const subgroup = { studyGroupId: 2, name: 'А', isActive: true };
const service = { findGroups: jest.fn(), findGroup: jest.fn(), createGroup: jest.fn(), updateGroup: jest.fn(), removeGroup: jest.fn(), findSubgroups: jest.fn(), findSubgroup: jest.fn(), createSubgroup: jest.fn(), updateSubgroup: jest.fn(), removeSubgroup: jest.fn() };
const controller = new AdminStudyGroupsController(service as unknown as AdminStudyGroupsService);
describe('AdminStudyGroupsController', () => {
  beforeEach(() => { jest.resetAllMocks(); });
  it('BE-365: получает список групп', async () => {
    service.findGroups.mockResolvedValue([]);
    await expect(controller.findGroups()).resolves.toEqual([]);
    expect(service.findGroups).toHaveBeenCalledTimes(1);
  });

  it('BE-366: передаёт идентификатор групп', async () => {
    await controller.findGroup('2');
    expect(service.findGroup).toHaveBeenCalledWith(2);
  });

  it('BE-367: валидирует создание групп', async () => {
    await controller.createGroup(group);
    expect(service.createGroup).toHaveBeenCalledWith(StudyGroupDto.from(group));
  });

  it('BE-368: валидирует обновление групп', async () => {
    await controller.updateGroup('2', group);
    expect(service.updateGroup).toHaveBeenCalledWith(2, StudyGroupDto.from(group));
  });

  it('BE-369: передаёт ID при удалении групп', async () => {
    await controller.removeGroup('2');
    expect(service.removeGroup).toHaveBeenCalledWith(2);
  });

  it('BE-370: отклоняет неверные данные и ID групп', async () => {
    await expect(controller.createGroup({})).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.updateGroup('0', group)).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.removeGroup('01')).rejects.toBeInstanceOf(BadRequestException);
    expect(service.createGroup).not.toHaveBeenCalled();
    expect(service.updateGroup).not.toHaveBeenCalled();
    expect(service.removeGroup).not.toHaveBeenCalled();
  });

  it('BE-371: получает список подгрупп', async () => {
    service.findSubgroups.mockResolvedValue([]);
    await expect(controller.findSubgroups()).resolves.toEqual([]);
    expect(service.findSubgroups).toHaveBeenCalledTimes(1);
  });

  it('BE-372: передаёт идентификатор подгрупп', async () => {
    await controller.findSubgroup('2');
    expect(service.findSubgroup).toHaveBeenCalledWith(2);
  });

  it('BE-373: валидирует создание подгрупп', async () => {
    await controller.createSubgroup(subgroup);
    expect(service.createSubgroup).toHaveBeenCalledWith(SubgroupDto.from(subgroup));
  });

  it('BE-374: валидирует обновление подгрупп', async () => {
    await controller.updateSubgroup('2', subgroup);
    expect(service.updateSubgroup).toHaveBeenCalledWith(2, SubgroupDto.from(subgroup));
  });

  it('BE-375: передаёт ID при удалении подгрупп', async () => {
    await controller.removeSubgroup('2');
    expect(service.removeSubgroup).toHaveBeenCalledWith(2);
  });

  it('BE-376: отклоняет неверные данные и ID подгрупп', async () => {
    await expect(controller.createSubgroup({})).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.updateSubgroup('0', subgroup)).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.removeSubgroup('01')).rejects.toBeInstanceOf(BadRequestException);
    expect(service.createSubgroup).not.toHaveBeenCalled();
    expect(service.updateSubgroup).not.toHaveBeenCalled();
    expect(service.removeSubgroup).not.toHaveBeenCalled();
  });

});
