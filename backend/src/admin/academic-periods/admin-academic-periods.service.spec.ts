import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service';
import { AdminAcademicPeriodsService } from './admin-academic-periods.service';
import { AcademicYearDto, SemesterDto, AcademicWeekDto } from './dto/academic-period.dto';

describe('AdminAcademicPeriodsService', () => {
  const yearDto = AcademicYearDto.from({ name: '2027/2028', startDate: '2027-09-01', endDate: '2028-08-31' });
  const semesterDto = SemesterDto.from({ academicYearId: 1, number: 1, startDate: '2027-09-01', endDate: '2028-01-31' });
  const weekDto = AcademicWeekDto.from({ semesterId: 2, number: 1, startDate: '2027-09-01', endDate: '2027-09-07' });
  const year = { id: 1, name: yearDto.name, startDate: yearDto.startDate, endDate: yearDto.endDate };
  const semester = { id: 2, academicYearId: semesterDto.academicYearId, number: semesterDto.number, startDate: semesterDto.startDate, endDate: semesterDto.endDate };
  const week = { id: 3, semesterId: weekDto.semesterId, number: weekDto.number, startDate: weekDto.startDate, endDate: weekDto.endDate };
  const delegate = () => ({ findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() });
  const tx = { academicYear: delegate(), semester: delegate(), academicWeek: delegate(), schedule: { count: jest.fn() } };
  const db = { ...tx, $transaction: jest.fn() };
  const service = new AdminAcademicPeriodsService(db as unknown as PrismaService);
  function prismaError(code: string) { return new Prisma.PrismaClientKnownRequestError('Test', { code, clientVersion: 'test' }); }
  beforeEach(() => {
    jest.resetAllMocks();
    db.$transaction.mockImplementation((operation: (client: typeof tx) => Promise<unknown>) => operation(tx));
    tx.academicYear.findUnique.mockResolvedValue(year); tx.semester.findUnique.mockResolvedValue(semester); tx.academicWeek.findUnique.mockResolvedValue(week);
    for (const model of [tx.academicYear, tx.semester, tx.academicWeek]) { model.findMany.mockResolvedValue([]); model.findFirst.mockResolvedValue(null); }
    tx.schedule.count.mockResolvedValue(0);
  });
  it('BE-393: получает список academic-years', async () => {
    tx.academicYear.findMany.mockResolvedValue([year]); await expect(service.findYears()).resolves.toEqual([year]); expect(tx.academicYear.findMany).toHaveBeenCalledWith({ orderBy: [{ startDate: "asc" }, { id: "asc" }] });
  });

  it('BE-394: получает запись academic-years', async () => {
    await expect(service.findYear(1)).resolves.toEqual(year);
  });

  it('BE-395: возвращает 404 для отсутствующей записи academic-years', async () => {
    tx.academicYear.findUnique.mockResolvedValue(null); await expect(service.findYear(1)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-396: создаёт запись academic-years в транзакции', async () => {
    tx.academicYear.create.mockResolvedValue(year); await expect(service.createYear(yearDto)).resolves.toEqual(year); expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  it('BE-397: запрещает пересечение academic-years', async () => {
    tx.academicYear.findFirst.mockResolvedValue(year); await expect(service.createYear(yearDto)).rejects.toBeInstanceOf(ConflictException); expect(tx.academicYear.create).not.toHaveBeenCalled();
  });

  it('BE-398: редактирует запись academic-years', async () => {
    tx.academicYear.update.mockResolvedValue(year); await expect(service.updateYear(1, yearDto)).resolves.toEqual(year); expect(tx.academicYear.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 1 } }));
  });

  it('BE-399: удаляет свободную запись academic-years', async () => {
    await expect(service.removeYear(1)).resolves.toBeUndefined(); expect(tx.academicYear.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('BE-400: запрещает удаление связанной записи academic-years', async () => {
    tx.academicYear.delete.mockRejectedValue(prismaError("P2003")); await expect(service.removeYear(1)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-401: получает список semesters', async () => {
    tx.semester.findMany.mockResolvedValue([semester]); await expect(service.findSemesters()).resolves.toEqual([semester]); expect(tx.semester.findMany).toHaveBeenCalledWith({ orderBy: [{ startDate: "asc" }, { id: "asc" }] });
  });

  it('BE-402: получает запись semesters', async () => {
    await expect(service.findSemester(2)).resolves.toEqual(semester);
  });

  it('BE-403: возвращает 404 для отсутствующей записи semesters', async () => {
    tx.semester.findUnique.mockResolvedValue(null); await expect(service.findSemester(2)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-404: создаёт запись semesters в транзакции', async () => {
    tx.semester.create.mockResolvedValue(semester); await expect(service.createSemester(semesterDto)).resolves.toEqual(semester); expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  it('BE-405: запрещает пересечение semesters', async () => {
    tx.semester.findFirst.mockResolvedValue(semester); await expect(service.createSemester(semesterDto)).rejects.toBeInstanceOf(ConflictException); expect(tx.semester.create).not.toHaveBeenCalled();
  });

  it('BE-406: редактирует запись semesters', async () => {
    tx.semester.update.mockResolvedValue(semester); await expect(service.updateSemester(2, semesterDto)).resolves.toEqual(semester); expect(tx.semester.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 2 } }));
  });

  it('BE-407: удаляет свободную запись semesters', async () => {
    await expect(service.removeSemester(2)).resolves.toBeUndefined(); expect(tx.semester.delete).toHaveBeenCalledWith({ where: { id: 2 } });
  });

  it('BE-408: запрещает удаление связанной записи semesters', async () => {
    tx.semester.delete.mockRejectedValue(prismaError("P2003")); await expect(service.removeSemester(2)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-409: получает список academic-weeks', async () => {
    tx.academicWeek.findMany.mockResolvedValue([week]); await expect(service.findWeeks()).resolves.toEqual([week]); expect(tx.academicWeek.findMany).toHaveBeenCalledWith({ orderBy: [{ startDate: "asc" }, { id: "asc" }] });
  });

  it('BE-410: получает запись academic-weeks', async () => {
    await expect(service.findWeek(3)).resolves.toEqual(week);
  });

  it('BE-411: возвращает 404 для отсутствующей записи academic-weeks', async () => {
    tx.academicWeek.findUnique.mockResolvedValue(null); await expect(service.findWeek(3)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-412: создаёт запись academic-weeks в транзакции', async () => {
    tx.academicWeek.create.mockResolvedValue(week); await expect(service.createWeek(weekDto)).resolves.toEqual(week); expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  it('BE-413: запрещает пересечение academic-weeks', async () => {
    tx.academicWeek.findFirst.mockResolvedValue(week); await expect(service.createWeek(weekDto)).rejects.toBeInstanceOf(ConflictException); expect(tx.academicWeek.create).not.toHaveBeenCalled();
  });

  it('BE-414: редактирует запись academic-weeks', async () => {
    tx.academicWeek.update.mockResolvedValue(week); await expect(service.updateWeek(3, weekDto)).resolves.toEqual(week); expect(tx.academicWeek.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 3 } }));
  });

  it('BE-415: удаляет свободную запись academic-weeks', async () => {
    await expect(service.removeWeek(3)).resolves.toBeUndefined(); expect(tx.academicWeek.delete).toHaveBeenCalledWith({ where: { id: 3 } });
  });

  it('BE-416: запрещает удаление связанной записи academic-weeks', async () => {
    tx.academicWeek.delete.mockRejectedValue(prismaError("P2003")); await expect(service.removeWeek(3)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-417: отклоняет семестр за пределами года', async () => {
    await expect(service.createSemester(SemesterDto.from({ academicYearId: 1, number: 2, startDate: '2027-08-31', endDate: '2027-09-10' }))).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-418: отклоняет неделю за пределами семестра', async () => {
    await expect(service.createWeek(AcademicWeekDto.from({ semesterId: 2, number: 1, startDate: '2028-01-30', endDate: '2028-02-01' }))).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-419: запрещает сужение года за границы семестра', async () => {
    tx.semester.findMany.mockResolvedValue([semester]); const dto = AcademicYearDto.from({ name: '2027/2028', startDate: '2027-10-01', endDate: '2028-08-31' }); await expect(service.updateYear(1, dto)).rejects.toBeInstanceOf(ConflictException); expect(tx.academicYear.update).not.toHaveBeenCalled();
  });

  it('BE-420: запрещает сужение семестра за границы недели', async () => {
    tx.academicWeek.findMany.mockResolvedValue([week]); const dto = SemesterDto.from({ academicYearId: 1, number: 1, startDate: '2027-09-02', endDate: '2028-01-31' }); await expect(service.updateSemester(2, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-421: запрещает перенос семестра', async () => {
    const dto = SemesterDto.from({ academicYearId: 99, number: 1, startDate: '2027-09-01', endDate: '2028-01-31' }); await expect(service.updateSemester(2, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-422: запрещает перенос недели', async () => {
    const dto = AcademicWeekDto.from({ semesterId: 99, number: 1, startDate: '2027-09-01', endDate: '2027-09-07' }); await expect(service.updateWeek(3, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-423: защищает неделю с расписанием от изменения', async () => {
    tx.schedule.count.mockResolvedValue(1); const dto = AcademicWeekDto.from({ semesterId: 2, number: 2, startDate: '2027-09-01', endDate: '2027-09-07' }); await expect(service.updateWeek(3, dto)).rejects.toBeInstanceOf(ConflictException); expect(tx.academicWeek.update).not.toHaveBeenCalled();
  });

  it('BE-424: отклоняет отсутствующего родителя семестра', async () => {
    tx.academicYear.findUnique.mockResolvedValue(null); await expect(service.createSemester(semesterDto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-425: отклоняет отсутствующего родителя недели', async () => {
    tx.semester.findUnique.mockResolvedValue(null); await expect(service.createWeek(weekDto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-426: обрабатывает повтор номера Prisma', async () => {
    tx.semester.create.mockRejectedValue(prismaError('P2002')); await expect(service.createSemester(semesterDto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-427: обрабатывает отсутствие удаляемой записи Prisma', async () => {
    tx.academicYear.delete.mockRejectedValue(prismaError('P2025')); await expect(service.removeYear(1)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-428: обрабатывает конфликт параллельной транзакции', async () => {
    db.$transaction.mockRejectedValue(prismaError('P2034')); await expect(service.createWeek(weekDto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-429: передаёт непредвиденную ошибку', async () => {
    const error = new Error('Database'); db.$transaction.mockRejectedValue(error); await expect(service.createYear(yearDto)).rejects.toBe(error);
  });

});
