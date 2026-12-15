import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service';
import { AdminSchedulesService } from './admin-schedules.service';
import { AdminScheduleDto } from './dto/admin-schedule.dto';

describe('AdminSchedulesService', () => {
  const row = { id: 3, academicWeekId: 2, version: 1, status: 'DRAFT', createdById: 7, _count: { lessons: 0 } };
  const detail = { ...row, lessons: [] };
  const dto = AdminScheduleDto.from({ academicWeekId: 2 });
  const db = { academicWeek: { findUnique: jest.fn() }, schedule: { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn() }, $transaction: jest.fn() };
  const service = new AdminSchedulesService(db as unknown as PrismaService);
  const error = (code: string) => new Prisma.PrismaClientKnownRequestError('test', { code, clientVersion: 'test' });
  beforeEach(() => {
    jest.resetAllMocks();
    db.$transaction.mockImplementation(async (operation: (tx: typeof db) => Promise<unknown>) => operation(db));
    db.academicWeek.findUnique.mockResolvedValue({ id: 2 }); db.schedule.findFirst.mockResolvedValue(null);
    db.schedule.findUnique.mockResolvedValue(detail); db.schedule.create.mockResolvedValue(row);
  });
  it('BE-479: возвращает версии только выбранной недели', async () => { db.schedule.findMany.mockResolvedValue([row]); await expect(service.findAll(2)).resolves.toEqual([row]); expect(db.schedule.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { academicWeekId: 2 }, orderBy: [{ version: 'desc' }, { id: 'desc' }] })); });

  it('BE-480: не загружает версии отсутствующей недели', async () => { db.academicWeek.findUnique.mockResolvedValue(null); await expect(service.findAll(2)).rejects.toBeInstanceOf(NotFoundException); expect(db.schedule.findMany).not.toHaveBeenCalled(); });

  it('BE-481: получает версию и связанные занятия', async () => { await expect(service.findOne(3)).resolves.toEqual(detail); expect(db.schedule.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 3 }, select: expect.objectContaining({ lessons: expect.objectContaining({ orderBy: [{ lessonDate: 'asc' }, { startTime: 'asc' }, { id: 'asc' }] }) }) })); });

  it('BE-482: возвращает 404 для отсутствующей версии', async () => { db.schedule.findUnique.mockResolvedValue(null); await expect(service.findOne(3)).rejects.toBeInstanceOf(NotFoundException); });

  it('BE-483: создаёт первую версию с автором из сеанса', async () => { await expect(service.create(dto, 7)).resolves.toEqual(row); expect(db.schedule.create).toHaveBeenCalledWith(expect.objectContaining({ data: { academicWeekId: 2, version: 1, status: 'DRAFT', createdById: 7 } })); expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); });

  it('BE-484: нумерует черновик после последней версии', async () => { db.schedule.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ version: 4 }); await service.create(dto, 7); expect(db.schedule.findFirst).toHaveBeenNthCalledWith(2, { where: { academicWeekId: 2 }, orderBy: { version: 'desc' }, select: { version: true } }); expect(db.schedule.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ version: 5 }) })); });

  it('BE-485: не создаёт второй черновик той же недели', async () => { db.schedule.findFirst.mockResolvedValueOnce({ id: 9 }); await expect(service.create(dto, 7)).rejects.toBeInstanceOf(ConflictException); expect(db.schedule.create).not.toHaveBeenCalled(); });

  it('BE-486: не создаёт черновик отсутствующей недели', async () => { db.academicWeek.findUnique.mockResolvedValue(null); await expect(service.create(dto, 7)).rejects.toBeInstanceOf(NotFoundException); expect(db.schedule.create).not.toHaveBeenCalled(); });

  it('BE-487: проверяет переполнение номера версии', async () => { db.schedule.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ version: 2147483647 }); await expect(service.create(dto, 7)).rejects.toBeInstanceOf(ConflictException); expect(db.schedule.create).not.toHaveBeenCalled(); });

  it('BE-488: обрабатывает конфликт уникальности и транзакции', async () => { for (const code of ['P2002', 'P2034']) { db.$transaction.mockRejectedValueOnce(error(code)); await expect(service.create(dto, 7)).rejects.toBeInstanceOf(ConflictException); } });

  it('BE-489: обрабатывает потерю связанной записи', async () => { db.schedule.create.mockRejectedValue(error('P2003')); await expect(service.create(dto, 7)).rejects.toBeInstanceOf(ConflictException); });

  it('BE-490: не скрывает неизвестную ошибку', async () => { const cause = new Error('database unavailable'); db.$transaction.mockRejectedValue(cause); await expect(service.create(dto, 7)).rejects.toBe(cause); });
});
