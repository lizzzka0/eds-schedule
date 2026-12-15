import { BadRequestException } from '@nestjs/common';
import { AdminGroupAcademicYearsController } from './admin-group-academic-years.controller';
import type { AdminGroupAcademicYearsService } from './admin-group-academic-years.service';
import { GroupAcademicYearDto } from './dto/group-academic-year.dto';

describe('AdminGroupAcademicYearsController', () => {
  const input = { studyGroupId: 1, academicYearId: 2, course: 3 };
  const row = { id: 4, ...input };
  const mock = { findAll: jest.fn(), findOne: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() };
  const controller = new AdminGroupAcademicYearsController(mock as unknown as AdminGroupAcademicYearsService);
  beforeEach(() => { jest.resetAllMocks(); mock.findAll.mockResolvedValue([row]); mock.findOne.mockResolvedValue(row); mock.create.mockResolvedValue(row); mock.update.mockResolvedValue(row); });
  it('BE-467: передаёт запрос списка сервису', async () => {
    await expect(controller.findAll()).resolves.toEqual([row]); expect(mock.findAll).toHaveBeenCalledTimes(1);
  });

  it('BE-468: преобразует идентификатор для чтения', async () => {
    await expect(controller.findOne('4')).resolves.toEqual(row); expect(mock.findOne).toHaveBeenCalledWith(4);
  });

  it('BE-469: передаёт валидированный DTO при создании', async () => {
    await expect(controller.create(input)).resolves.toEqual(row); expect(mock.create).toHaveBeenCalledWith(GroupAcademicYearDto.from(input));
  });

  it('BE-470: передаёт идентификатор и DTO при обновлении', async () => {
    await expect(controller.update('4', input)).resolves.toEqual(row); expect(mock.update).toHaveBeenCalledWith(4, GroupAcademicYearDto.from(input));
  });

  it('BE-471: передаёт идентификатор при удалении', async () => {
    await expect(controller.remove('4')).resolves.toBeUndefined(); expect(mock.remove).toHaveBeenCalledWith(4);
  });

  it('BE-472: отклоняет неверные данные до вызова сервиса', async () => {
    await expect(controller.create({ ...input, course: 0 })).rejects.toBeInstanceOf(BadRequestException); await expect(controller.update('0', input)).rejects.toBeInstanceOf(BadRequestException); await expect(controller.remove('x')).rejects.toBeInstanceOf(BadRequestException); expect(mock.create).not.toHaveBeenCalled(); expect(mock.update).not.toHaveBeenCalled(); expect(mock.remove).not.toHaveBeenCalled();
  });
});
