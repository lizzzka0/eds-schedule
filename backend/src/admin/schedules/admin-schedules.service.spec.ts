import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service';
import { AdminSchedulesService } from './admin-schedules.service';
import { AdminScheduleDto } from './dto/admin-schedule.dto';

describe('AdminSchedulesService', () => {
  const row = { id: 3, academicWeekId: 2, version: 1, status: 'DRAFT', createdById: 7, _count: { lessons: 0 } };
  const detail = { ...row, lessons: [] };
  const dto = AdminScheduleDto.from({ academicWeekId: 2 });
  const db = { academicWeek: { findUnique: jest.fn() }, schedule: { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn(), update: jest.fn(), findUniqueOrThrow: jest.fn(), delete: jest.fn(), deleteMany: jest.fn() }, lesson: { findMany: jest.fn(), createMany: jest.fn(), deleteMany: jest.fn() }, $transaction: jest.fn() };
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

  const lesson = { id: 10, scheduleId: 3, groupAcademicYearId: 1, subgroupId: null, teacherId: 1, disciplineId: 1, classroomId: null, lessonDate: new Date('2027-09-01'), startTime: new Date('1970-01-01T09:00:00Z'), endTime: new Date('1970-01-01T10:00:00Z'), lessonType: 'LECTURE' };
  it('BE-545: не публикует отсутствующую версию', async () => {
    db.schedule.findUnique.mockResolvedValue(null); await expect(service.publish(3, 7)).rejects.toBeInstanceOf(NotFoundException); expect(db.schedule.updateMany).not.toHaveBeenCalled();
  });
  it('BE-546: не публикует архивную или уже опубликованную версию', async () => {
    for (const status of ['PUBLISHED', 'ARCHIVED']) { db.schedule.findUnique.mockResolvedValueOnce({ ...row, status }); await expect(service.publish(3, 7)).rejects.toBeInstanceOf(ConflictException); }
    expect(db.lesson.findMany).not.toHaveBeenCalled(); expect(db.schedule.updateMany).not.toHaveBeenCalled();
  });
  it('BE-547: отклоняет пустой черновик', async () => {
    db.lesson.findMany.mockResolvedValue([]); await expect(service.publish(3, 7)).rejects.toBeInstanceOf(ConflictException); expect(db.schedule.updateMany).not.toHaveBeenCalled();
  });
  it('BE-548: проверяет конфликты до изменения статусов', async () => {
    db.lesson.findMany.mockResolvedValue([lesson, { ...lesson, id: 11 }]); await expect(service.publish(3, 7)).rejects.toBeInstanceOf(ConflictException); expect(db.schedule.updateMany).not.toHaveBeenCalled();
  });
  it('BE-549: архивирует старую публикацию и публикует черновик в транзакции', async () => {
    const published = { ...row, status: 'PUBLISHED', publishedById: 7 }; db.schedule.findUnique.mockResolvedValue({ ...row, academicWeek: copySourceWeek }); db.lesson.findMany.mockResolvedValue([copyLesson]); db.schedule.update.mockResolvedValue(published);
    await expect(service.publish(3, 7)).resolves.toEqual(published);
    expect(db.schedule.updateMany).toHaveBeenCalledWith({ where: { academicWeekId: 2, status: 'PUBLISHED' }, data: { status: 'ARCHIVED' } });
    expect(db.schedule.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 3 }, data: { status: 'PUBLISHED', publishedAt: expect.any(Date), publishedById: 7 } }));
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });
  it('BE-550: копирует занятия опубликованной версии в новый черновик', async () => {
    const source = { ...lesson, id: 20, scheduleId: 9 };
    db.schedule.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ version: 2 }).mockResolvedValueOnce({ id: 9, lessons: [source] });
    const result = { ...row, version: 3, _count: { lessons: 1 } }; db.schedule.findUniqueOrThrow.mockResolvedValue(result);
    await expect(service.create(dto, 7)).resolves.toEqual(result);
    expect(db.lesson.createMany).toHaveBeenCalledWith({ data: [{ scheduleId: 3, groupAcademicYearId: 1, subgroupId: null, teacherId: 1, disciplineId: 1, classroomId: null, lessonDate: source.lessonDate, startTime: source.startTime, endTime: source.endTime, lessonType: 'LECTURE' }] });
    expect(db.schedule.updateMany).not.toHaveBeenCalled();
  });
  it('BE-490: не скрывает неизвестную ошибку', async () => { const cause = new Error('database unavailable'); db.$transaction.mockRejectedValue(cause); await expect(service.create(dto, 7)).rejects.toBe(cause); });
  const copySourceWeek = { id: 1, semesterId: 5, semester: { academicYearId: 9 }, startDate: new Date('2027-09-01'), endDate: new Date('2027-09-07') };
  const copyTargetWeek = { id: 2, semesterId: 5, startDate: new Date('2027-09-08'), endDate: new Date('2027-09-14') };
  const copyLesson = { ...lesson, lessonDate: new Date('2027-09-03'), groupAcademicYear: { academicYearId: 9, studyGroupId: 4, studyGroup: { isActive: true } }, subgroup: null, teacher: { isActive: true }, discipline: { isActive: true }, classroom: null };
  function copyWeeks() { db.academicWeek.findUnique.mockResolvedValueOnce(copySourceWeek).mockResolvedValueOnce(copyTargetWeek); }
  function copyRows(rows: typeof copyLesson[]) { db.schedule.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ lessons: rows }).mockResolvedValueOnce(null); }
  it('BE-551: отклоняет совпадающие и отсутствующие недели', async () => {
    await expect(service.copyWeek(1, 1, 7)).rejects.toBeInstanceOf(ConflictException);
    db.academicWeek.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(copyTargetWeek);
    await expect(service.copyWeek(1, 2, 7)).rejects.toBeInstanceOf(NotFoundException);
    expect(db.schedule.create).not.toHaveBeenCalled();
  });
  it('BE-552: не копирует между семестрами', async () => {
    db.academicWeek.findUnique.mockResolvedValueOnce(copySourceWeek).mockResolvedValueOnce({ ...copyTargetWeek, semesterId: 6 });
    await expect(service.copyWeek(1, 2, 7)).rejects.toBeInstanceOf(ConflictException); expect(db.schedule.create).not.toHaveBeenCalled();
  });
  it('BE-553: не перезаписывает существующий черновик или публикацию', async () => {
    copyWeeks(); db.schedule.findFirst.mockResolvedValueOnce({ id: 4 });
    await expect(service.copyWeek(1, 2, 7)).rejects.toBeInstanceOf(ConflictException);
    expect(db.schedule.findFirst).toHaveBeenCalledWith({ where: { academicWeekId: 2, status: { in: ['DRAFT', 'PUBLISHED'] } }, select: { id: true } });
    expect(db.schedule.create).not.toHaveBeenCalled();
  });
  it('BE-554: требует непустую опубликованную версию', async () => {
    copyWeeks(); copyRows([]); await expect(service.copyWeek(1, 2, 7)).rejects.toBeInstanceOf(ConflictException);
    expect(db.schedule.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { academicWeekId: 1, status: 'PUBLISHED' } })); expect(db.schedule.create).not.toHaveBeenCalled();
  });
  it('BE-555: отклоняет выход за границы и неактивные справочники до записи', async () => {
    copyWeeks(); copyRows([{ ...copyLesson, lessonDate: new Date('2027-09-09') }]); await expect(service.copyWeek(1, 2, 7)).rejects.toBeInstanceOf(ConflictException);
    db.schedule.findFirst.mockReset(); db.schedule.findFirst.mockResolvedValue(null);
    copyWeeks(); copyRows([{ ...copyLesson, teacher: { isActive: false } }]); await expect(service.copyWeek(1, 2, 7)).rejects.toBeInstanceOf(ConflictException);
    expect(db.schedule.create).not.toHaveBeenCalled(); expect(db.lesson.createMany).not.toHaveBeenCalled();
  });
  it('BE-556: переносит даты и создаёт независимый черновик в транзакции', async () => {
    copyWeeks(); db.schedule.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ lessons: [copyLesson] }).mockResolvedValueOnce({ version: 4 });
    const result = { ...row, version: 5, _count: { lessons: 1 } }; db.schedule.findUniqueOrThrow.mockResolvedValue(result);
    await expect(service.copyWeek(1, 2, 7)).resolves.toEqual(result);
    expect(db.schedule.create).toHaveBeenCalledWith(expect.objectContaining({ data: { academicWeekId: 2, version: 5, status: 'DRAFT', createdById: 7 } }));
    expect(db.lesson.createMany).toHaveBeenCalledWith({ data: [{ scheduleId: 3, groupAcademicYearId: 1, subgroupId: null, teacherId: 1, disciplineId: 1, classroomId: null, lessonDate: new Date('2027-09-10'), startTime: lesson.startTime, endTime: lesson.endTime, lessonType: 'LECTURE' }] });
    expect(db.schedule.updateMany).not.toHaveBeenCalled(); expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });

  it('BE-557: не удаляет отсутствующий черновик', async () => {
    db.schedule.findUnique.mockResolvedValue(null);
    await expect(service.removeDraft(3)).rejects.toBeInstanceOf(NotFoundException);
    expect(db.lesson.deleteMany).not.toHaveBeenCalled();
  });
  it('BE-558: запрещает отменять опубликованную и архивную версии', async () => {
    for (const status of ['PUBLISHED', 'ARCHIVED']) {
      db.schedule.findUnique.mockResolvedValueOnce({ status });
      await expect(service.removeDraft(3)).rejects.toBeInstanceOf(ConflictException);
    }
    expect(db.schedule.delete).not.toHaveBeenCalled(); expect(db.lesson.deleteMany).not.toHaveBeenCalled();
  });
  it('BE-559: удаляет только занятия и запись выбранного черновика в транзакции', async () => {
    db.schedule.findUnique.mockResolvedValue({ status: 'DRAFT' });
    await service.removeDraft(3);
    expect(db.lesson.deleteMany).toHaveBeenCalledWith({ where: { scheduleId: 3 } });
    expect(db.schedule.delete).toHaveBeenCalledWith({ where: { id: 3 } });
    expect(db.lesson.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(db.schedule.delete.mock.invocationCallOrder[0]);
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });
  it('BE-560: не очищает отсутствующую, текущую или будущую неделю', async () => {
    const today = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    db.academicWeek.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ endDate: new Date(today) }).mockResolvedValueOnce({ endDate: new Date('9999-12-31') });
    await expect(service.clearPastWeek(2)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.clearPastWeek(2)).rejects.toBeInstanceOf(ConflictException);
    await expect(service.clearPastWeek(2)).rejects.toBeInstanceOf(ConflictException);
    expect(db.schedule.findMany).not.toHaveBeenCalled(); expect(db.lesson.deleteMany).not.toHaveBeenCalled();
  });
  it('BE-561: очищает все версии только завершившейся недели в транзакции', async () => {
    db.academicWeek.findUnique.mockResolvedValue({ endDate: new Date('2000-09-07') });
    db.schedule.findMany.mockResolvedValue([{ id: 3 }, { id: 4 }]);
    await service.clearPastWeek(2);
    expect(db.schedule.findMany).toHaveBeenCalledWith({ where: { academicWeekId: 2 }, select: { id: true } });
    expect(db.lesson.deleteMany).toHaveBeenCalledWith({ where: { scheduleId: { in: [3, 4] } } });
    expect(db.schedule.deleteMany).toHaveBeenCalledWith({ where: { academicWeekId: 2, id: { in: [3, 4] } } });
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  });
  it('BE-562: допускает пустую прошлую неделю и обрабатывает конфликт транзакции', async () => {
    db.academicWeek.findUnique.mockResolvedValue({ endDate: new Date('2000-09-07') }); db.schedule.findMany.mockResolvedValue([]);
    await service.clearPastWeek(2); expect(db.lesson.deleteMany).not.toHaveBeenCalled(); expect(db.schedule.deleteMany).not.toHaveBeenCalled();
    db.$transaction.mockRejectedValueOnce(error('P2034'));
    await expect(service.clearPastWeek(2)).rejects.toBeInstanceOf(ConflictException);
  });
  it('BE-563: повторно проверяет даты и время перед публикацией', async () => {
    db.schedule.findUnique.mockResolvedValue({ ...row, academicWeek: copySourceWeek });
    for (const invalid of [{ ...copyLesson, lessonDate: new Date('2027-09-08') }, { ...copyLesson, endTime: copyLesson.startTime }]) {
      db.lesson.findMany.mockResolvedValueOnce([invalid]);
      await expect(service.publish(3, 7)).rejects.toBeInstanceOf(ConflictException);
    }
    expect(db.schedule.updateMany).not.toHaveBeenCalled(); expect(db.schedule.update).not.toHaveBeenCalled();
  });
  it('BE-564: отклоняет публикацию после деактивации справочных записей', async () => {
    db.schedule.findUnique.mockResolvedValue({ ...row, academicWeek: copySourceWeek });
    const invalidRows = [
      { ...copyLesson, teacher: { isActive: false } },
      { ...copyLesson, discipline: { isActive: false } },
      { ...copyLesson, groupAcademicYear: { ...copyLesson.groupAcademicYear, studyGroup: { isActive: false } } },
      { ...copyLesson, classroomId: 5, classroom: { isActive: false } },
      { ...copyLesson, subgroupId: 6, subgroup: { studyGroupId: 4, isActive: false } },
    ];
    for (const invalid of invalidRows) {
      db.lesson.findMany.mockResolvedValueOnce([invalid]);
      await expect(service.publish(3, 7)).rejects.toBeInstanceOf(ConflictException);
    }
    expect(db.schedule.updateMany).not.toHaveBeenCalled(); expect(db.schedule.update).not.toHaveBeenCalled();
  });
  it('BE-565: отклоняет группу другого года и подгруппу другой группы', async () => {
    db.schedule.findUnique.mockResolvedValue({ ...row, academicWeek: copySourceWeek });
    for (const invalid of [{ ...copyLesson, groupAcademicYear: { ...copyLesson.groupAcademicYear, academicYearId: 10 } }, { ...copyLesson, subgroupId: 6, subgroup: { studyGroupId: 8, isActive: true } }]) {
      db.lesson.findMany.mockResolvedValueOnce([invalid]);
      await expect(service.publish(3, 7)).rejects.toBeInstanceOf(ConflictException);
    }
    expect(db.schedule.updateMany).not.toHaveBeenCalled(); expect(db.schedule.update).not.toHaveBeenCalled();
  });
});
