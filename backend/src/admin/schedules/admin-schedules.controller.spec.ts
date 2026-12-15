import { BadRequestException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/guards/auth.guard';
import { AdminSchedulesController } from './admin-schedules.controller';
import type { AdminSchedulesService } from './admin-schedules.service';
import { AdminScheduleDto } from './dto/admin-schedule.dto';

describe('AdminSchedulesController', () => {
  const row = { id: 3, academicWeekId: 2, version: 1, status: 'DRAFT' };
  const detail = { ...row, lessons: [] };
  const request = { authUser: { id: 7 } } as unknown as AuthenticatedRequest;
  const mock = { findAll: jest.fn(), findOne: jest.fn(), create: jest.fn() };
  const controller = new AdminSchedulesController(mock as unknown as AdminSchedulesService);
  beforeEach(() => { jest.resetAllMocks(); mock.findAll.mockResolvedValue([row]); mock.findOne.mockResolvedValue(detail); mock.create.mockResolvedValue(row); });
  it('BE-491: передаёт фильтр недели сервису', async () => { await expect(controller.findAll('2')).resolves.toEqual([row]); expect(mock.findAll).toHaveBeenCalledWith(2); });

  it('BE-492: передаёт идентификатор версии', async () => { await expect(controller.findOne('3')).resolves.toEqual(detail); expect(mock.findOne).toHaveBeenCalledWith(3); });

  it('BE-493: передаёт DTO и автора из сеанса', async () => { await expect(controller.create({ academicWeekId: 2, createdById: 99 }, request)).resolves.toEqual(row); expect(mock.create).toHaveBeenCalledWith(new AdminScheduleDto(2), 7); });

  it('BE-494: отклоняет неправильный параметр чтения', async () => { await expect(controller.findAll(undefined)).rejects.toBeInstanceOf(BadRequestException); await expect(controller.findOne('0')).rejects.toBeInstanceOf(BadRequestException); expect(mock.findAll).not.toHaveBeenCalled(); expect(mock.findOne).not.toHaveBeenCalled(); });

  it('BE-495: отклоняет неправильное тело запроса', async () => { await expect(controller.create({ academicWeekId: -1 }, request)).rejects.toBeInstanceOf(BadRequestException); expect(mock.create).not.toHaveBeenCalled(); });
});
