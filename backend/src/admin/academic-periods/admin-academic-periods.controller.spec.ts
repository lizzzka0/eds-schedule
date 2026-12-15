import { BadRequestException } from '@nestjs/common';
import { AdminAcademicPeriodsController } from './admin-academic-periods.controller';
import type { AdminAcademicPeriodsService } from './admin-academic-periods.service';

describe('AdminAcademicPeriodsController', () => {
  const year = { name: '2027/2028', startDate: '2027-09-01', endDate: '2028-08-31' };
  const semester = { academicYearId: 1, number: 1, startDate: '2027-09-01', endDate: '2028-01-31' };
  const week = { semesterId: 2, number: 1, startDate: '2027-09-01', endDate: '2027-09-07' };
  const service = {
    findYears: jest.fn(), findYear: jest.fn(), createYear: jest.fn(), updateYear: jest.fn(), removeYear: jest.fn(),
    findSemesters: jest.fn(), findSemester: jest.fn(), createSemester: jest.fn(), updateSemester: jest.fn(), removeSemester: jest.fn(),
    findWeeks: jest.fn(), findWeek: jest.fn(), createWeek: jest.fn(), updateWeek: jest.fn(), removeWeek: jest.fn(),
  };
  const controller = new AdminAcademicPeriodsController(service as unknown as AdminAcademicPeriodsService);
  beforeEach(() => { jest.resetAllMocks(); });
  it('BE-430: передаёт запрос списка academic-years', async () => {
    service.findYears.mockResolvedValue([]); await expect(controller.findYears()).resolves.toEqual([]); expect(service.findYears).toHaveBeenCalledTimes(1);
  });

  it('BE-431: передаёт числовой ID academic-years', async () => {
    await controller.findYear("5"); expect(service.findYear).toHaveBeenCalledWith(5);
  });

  it('BE-432: валидирует тело при создании academic-years', async () => {
    await controller.createYear(year); expect(service.createYear).toHaveBeenCalledWith(expect.objectContaining({ startDate: new Date(year.startDate) })); await expect(controller.createYear({})).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-433: валидирует редактирование academic-years', async () => {
    await controller.updateYear("5", year); expect(service.updateYear).toHaveBeenCalledWith(5, expect.objectContaining({ endDate: new Date(year.endDate) })); await expect(controller.updateYear("0", year)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-434: проверяет ID удаления academic-years', async () => {
    await controller.removeYear("5"); expect(service.removeYear).toHaveBeenCalledWith(5); await expect(controller.removeYear("abc")).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-435: передаёт запрос списка semesters', async () => {
    service.findSemesters.mockResolvedValue([]); await expect(controller.findSemesters()).resolves.toEqual([]); expect(service.findSemesters).toHaveBeenCalledTimes(1);
  });

  it('BE-436: передаёт числовой ID semesters', async () => {
    await controller.findSemester("5"); expect(service.findSemester).toHaveBeenCalledWith(5);
  });

  it('BE-437: валидирует тело при создании semesters', async () => {
    await controller.createSemester(semester); expect(service.createSemester).toHaveBeenCalledWith(expect.objectContaining({ startDate: new Date(semester.startDate) })); await expect(controller.createSemester({})).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-438: валидирует редактирование semesters', async () => {
    await controller.updateSemester("5", semester); expect(service.updateSemester).toHaveBeenCalledWith(5, expect.objectContaining({ endDate: new Date(semester.endDate) })); await expect(controller.updateSemester("0", semester)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-439: проверяет ID удаления semesters', async () => {
    await controller.removeSemester("5"); expect(service.removeSemester).toHaveBeenCalledWith(5); await expect(controller.removeSemester("abc")).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-440: передаёт запрос списка academic-weeks', async () => {
    service.findWeeks.mockResolvedValue([]); await expect(controller.findWeeks()).resolves.toEqual([]); expect(service.findWeeks).toHaveBeenCalledTimes(1);
  });

  it('BE-441: передаёт числовой ID academic-weeks', async () => {
    await controller.findWeek("5"); expect(service.findWeek).toHaveBeenCalledWith(5);
  });

  it('BE-442: валидирует тело при создании academic-weeks', async () => {
    await controller.createWeek(week); expect(service.createWeek).toHaveBeenCalledWith(expect.objectContaining({ startDate: new Date(week.startDate) })); await expect(controller.createWeek({})).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-443: валидирует редактирование academic-weeks', async () => {
    await controller.updateWeek("5", week); expect(service.updateWeek).toHaveBeenCalledWith(5, expect.objectContaining({ endDate: new Date(week.endDate) })); await expect(controller.updateWeek("0", week)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BE-444: проверяет ID удаления academic-weeks', async () => {
    await controller.removeWeek("5"); expect(service.removeWeek).toHaveBeenCalledWith(5); await expect(controller.removeWeek("abc")).rejects.toBeInstanceOf(BadRequestException);
  });

});
