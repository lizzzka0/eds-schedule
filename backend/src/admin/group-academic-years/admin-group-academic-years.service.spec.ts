import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service';
import { AdminGroupAcademicYearsService } from './admin-group-academic-years.service';
import { GroupAcademicYearDto } from './dto/group-academic-year.dto';

describe('AdminGroupAcademicYearsService', () => {
  const data = { studyGroupId: 1, academicYearId: 2, course: 3 };
  const dto = GroupAcademicYearDto.from(data);
  const row = { id: 4, ...data };
  const changed = { ...data, course: 4 };
  const db = {
    groupAcademicYear: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    studyGroup: { findUnique: jest.fn() }, academicYear: { findUnique: jest.fn() }, lesson: { count: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new AdminGroupAcademicYearsService(db as unknown as PrismaService);
  const error = (code: string) => new Prisma.PrismaClientKnownRequestError('test', { code, clientVersion: 'test' });
  beforeEach(() => {
    jest.resetAllMocks();
    db.$transaction.mockImplementation(async (operation: (tx: typeof db) => Promise<unknown>) => operation(db));
    db.groupAcademicYear.findUnique.mockResolvedValue(row);
    db.studyGroup.findUnique.mockResolvedValue({ isActive: true }); db.academicYear.findUnique.mockResolvedValue({ id: 2 });
    db.lesson.count.mockResolvedValue(0); db.groupAcademicYear.create.mockResolvedValue(row);
    db.groupAcademicYear.update.mockResolvedValue({ id: 4, ...changed }); db.groupAcademicYear.delete.mockResolvedValue(row);
  });
  it('BE-453: получает список с устойчивой сортировкой', async () => {
    db.groupAcademicYear.findMany.mockResolvedValue([row]); await expect(service.findAll()).resolves.toEqual([row]); expect(db.groupAcademicYear.findMany).toHaveBeenCalledWith({ orderBy: [{ academicYearId: 'asc' }, { studyGroupId: 'asc' }, { id: 'asc' }] });
  });

  it('BE-454: получает отдельную запись', async () => {
    await expect(service.findOne(4)).resolves.toEqual(row); expect(db.groupAcademicYear.findUnique).toHaveBeenCalledWith({ where: { id: 4 } });
  });

  it('BE-455: возвращает 404 для отсутствующей записи', async () => {
    db.groupAcademicYear.findUnique.mockResolvedValue(null); await expect(service.findOne(4)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BE-456: создаёт запись в сериализуемой транзакции', async () => {
    await expect(service.create(dto)).resolves.toEqual(row); expect(db.groupAcademicYear.create).toHaveBeenCalledWith({ data }); expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  it('BE-457: запрещает создание без группы', async () => {
    db.studyGroup.findUnique.mockResolvedValue(null); await expect(service.create(dto)).rejects.toBeInstanceOf(NotFoundException); expect(db.groupAcademicYear.create).not.toHaveBeenCalled();
  });

  it('BE-458: запрещает назначение неактивной группе', async () => {
    db.studyGroup.findUnique.mockResolvedValue({ isActive: false }); await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException); expect(db.groupAcademicYear.create).not.toHaveBeenCalled();
  });

  it('BE-459: запрещает создание без учебного года', async () => {
    db.academicYear.findUnique.mockResolvedValue(null); await expect(service.create(dto)).rejects.toBeInstanceOf(NotFoundException); expect(db.groupAcademicYear.create).not.toHaveBeenCalled();
  });

  it('BE-460: обрабатывает дубликат группы в учебном году', async () => {
    db.groupAcademicYear.create.mockRejectedValue(error('P2002')); await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-461: меняет курс свободной записи', async () => {
    await expect(service.update(4, GroupAcademicYearDto.from(changed))).resolves.toEqual({ id: 4, ...changed }); expect(db.lesson.count).toHaveBeenCalledWith({ where: { groupAcademicYearId: 4 } }); expect(db.groupAcademicYear.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { course: 4 } });
  });

  it('BE-462: запрещает перенос между группами и годами', async () => {
    for (const input of [{ ...data, studyGroupId: 9 }, { ...data, academicYearId: 9 }]) await expect(service.update(4, GroupAcademicYearDto.from(input))).rejects.toBeInstanceOf(ConflictException); expect(db.groupAcademicYear.update).not.toHaveBeenCalled();
  });

  it('BE-463: защищает курс записи с занятиями', async () => {
    db.lesson.count.mockResolvedValue(1); await expect(service.update(4, GroupAcademicYearDto.from(changed))).rejects.toBeInstanceOf(ConflictException); expect(db.groupAcademicYear.update).not.toHaveBeenCalled();
  });

  it('BE-464: разрешает сохранение прежнего курса без записи в БД', async () => {
    await expect(service.update(4, dto)).resolves.toEqual(row); expect(db.groupAcademicYear.update).not.toHaveBeenCalled(); expect(db.lesson.count).not.toHaveBeenCalled();
  });

  it('BE-465: удаляет запись и обрабатывает запрет внешнего ключа', async () => {
    await expect(service.remove(4)).resolves.toBeUndefined(); expect(db.groupAcademicYear.delete).toHaveBeenCalledWith({ where: { id: 4 } }); db.groupAcademicYear.delete.mockRejectedValue(error('P2003')); await expect(service.remove(4)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BE-466: обрабатывает отсутствие записи и конфликт транзакции', async () => {
    db.groupAcademicYear.delete.mockRejectedValue(error('P2025')); await expect(service.remove(4)).rejects.toBeInstanceOf(NotFoundException); db.$transaction.mockRejectedValue(error('P2034')); await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
  });
});
