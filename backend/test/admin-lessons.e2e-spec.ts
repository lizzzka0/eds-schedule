import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { getFrontendOrigin } from '../src/auth/frontend-origin';
import { SESSION_COOKIE_NAME } from '../src/auth/session-cookie';

const endpoint = '/api/admin/schedules';
const origin = getFrontendOrigin();

describe('AdminLessons — интеграционное тестирование', () => {
  let app: INestApplication<App>; let prisma: PrismaService; let verified = false;
  let userId = 0; let yearId = 0; let semesterId = 0; let weekId = 0; let emptyWeekId = 0;
  let programId = 0; let groupId = 0; let entryId = 0; let teacherId = 0; let disciplineId = 0;
  let draftId = 0; let subgroupId = 0; let secondSubgroupId = 0; let secondTeacherId = 0; let classroomId = 0; let foreignGroupId = 0; let foreignSubgroupId = 0; let publishedId = 0; let archivedId = 0; let first = 0; let cookie: string;
  const prefix = `IT-LESSON-${randomUUID()}`;
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication(); await app.init(); prisma = app.get(PrismaService);
    const db = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (db[0]?.name !== 'eds_schedule_test') throw new Error('Разрешена только eds_schedule_test');
    verified = true;
    userId = (await prisma.user.create({ data: { username: `test-lesson-${randomUUID()}`, fullName: 'Тестовый методист', passwordHash: 'unused-test-hash', role: 'ADMIN' } })).id;
    const token = randomBytes(32).toString('hex');
    await prisma.session.create({ data: { userId, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3600000) } });
    cookie = `${SESSION_COOKIE_NAME}=${token}`;
    const existing = await prisma.academicYear.findMany();
    for (let candidate = 2100; candidate < 9900; candidate += 2) {
      const start = new Date(`${candidate}-09-01`); const end = new Date(`${candidate + 1}-08-31`);
      if (!existing.some((year) => (year.startDate <= end && year.endDate >= start) || year.name === `${candidate}/${candidate + 1}`)) { first = candidate; break; }
    }
    if (!first) throw new Error('Нет свободного учебного года для тестов');
    yearId = (await prisma.academicYear.create({ data: { name: `${first}/${first + 1}`, startDate: new Date(`${first}-09-01`), endDate: new Date(`${first + 1}-08-31`) } })).id;
    semesterId = (await prisma.semester.create({ data: { academicYearId: yearId, number: 1, startDate: new Date(`${first}-09-01`), endDate: new Date(`${first + 1}-01-31`) } })).id;
    weekId = (await prisma.academicWeek.create({ data: { semesterId, number: 1, startDate: new Date(`${first}-09-01`), endDate: new Date(`${first}-09-07`) } })).id;
    emptyWeekId = (await prisma.academicWeek.create({ data: { semesterId, number: 2, startDate: new Date(`${first}-09-08`), endDate: new Date(`${first}-09-14`) } })).id;
    programId = (await prisma.educationalProgram.create({ data: { name: prefix } })).id;
    groupId = (await prisma.studyGroup.create({ data: { programId, name: prefix, studyForm: 'FULL_TIME' } })).id;
    entryId = (await prisma.groupAcademicYear.create({ data: { studyGroupId: groupId, academicYearId: yearId, course: 1 } })).id;
    teacherId = (await prisma.teacher.create({ data: { lastName: prefix, firstName: 'Тест' } })).id;
    disciplineId = (await prisma.discipline.create({ data: { name: prefix } })).id;
    const stamp = new Date('2026-01-01T00:00:00Z');
    archivedId = (await prisma.schedule.create({ data: { academicWeekId: weekId, version: 1, status: 'ARCHIVED', createdAt: stamp, publishedAt: stamp, createdById: userId, publishedById: userId } })).id;
    publishedId = (await prisma.schedule.create({ data: { academicWeekId: weekId, version: 2, status: 'PUBLISHED', createdAt: stamp, publishedAt: stamp, createdById: userId, publishedById: userId } })).id;
    await addLesson(publishedId);
    subgroupId = (await prisma.subgroup.create({ data: { studyGroupId: groupId, name: 'А' } })).id;
    secondSubgroupId = (await prisma.subgroup.create({ data: { studyGroupId: groupId, name: 'В' } })).id;
    secondTeacherId = (await prisma.teacher.create({ data: { lastName: `${prefix}-other`, firstName: 'Тест' } })).id;
    foreignGroupId = (await prisma.studyGroup.create({ data: { programId, name: `${prefix}-other`, studyForm: 'FULL_TIME' } })).id;
    foreignSubgroupId = (await prisma.subgroup.create({ data: { studyGroupId: foreignGroupId, name: 'Б' } })).id;
    classroomId = (await prisma.classroom.create({ data: { number: `IT-${randomUUID().slice(0, 20)}` } })).id;
  });
  async function addLesson(scheduleId: number) {
    await prisma.lesson.create({ data: { scheduleId, groupAcademicYearId: entryId, teacherId, disciplineId, lessonDate: new Date(`${first}-09-01`), startTime: new Date('1970-01-01T09:00:00Z'), endTime: new Date('1970-01-01T10:00:00Z'), lessonType: 'LECTURE' } });
  }
  async function cleanSchedules(onlyDrafts: boolean) {
    const ids = [weekId, emptyWeekId].filter((id) => id > 0);
    if (!ids.length) return;
    const rows = await prisma.schedule.findMany({ where: { academicWeekId: { in: ids }, ...(onlyDrafts ? { status: 'DRAFT' as const } : {}) }, select: { id: true } });
    const scheduleIds = rows.map((row) => row.id);
    await prisma.lesson.deleteMany({ where: { scheduleId: { in: scheduleIds } } });
    await prisma.schedule.deleteMany({ where: { id: { in: scheduleIds } } });
  }
  beforeEach(async () => {
    draftId = (await prisma.schedule.create({ data: { academicWeekId: weekId, version: 3, status: 'DRAFT', createdById: userId } })).id;
  });
  afterEach(async () => { if (verified) { await cleanSchedules(true); if (teacherId) await prisma.teacher.update({ where: { id: teacherId }, data: { isActive: true } }); } });
  afterAll(async () => {
    try {
      if (!verified) return;
      await cleanSchedules(false);
      if (entryId) await prisma.groupAcademicYear.deleteMany({ where: { id: entryId } });
      if (subgroupId || foreignSubgroupId || secondSubgroupId) await prisma.subgroup.deleteMany({ where: { id: { in: [subgroupId, foreignSubgroupId, secondSubgroupId].filter((id) => id > 0) } } });
      if (groupId || foreignGroupId) await prisma.studyGroup.deleteMany({ where: { id: { in: [groupId, foreignGroupId].filter((id) => id > 0) } } });
      if (classroomId) await prisma.classroom.deleteMany({ where: { id: classroomId } });
      if (programId) await prisma.educationalProgram.deleteMany({ where: { id: programId } });
      if (teacherId || secondTeacherId) await prisma.teacher.deleteMany({ where: { id: { in: [teacherId, secondTeacherId].filter((id) => id > 0) } } });
      if (disciplineId) await prisma.discipline.deleteMany({ where: { id: disciplineId } });
      if (weekId || emptyWeekId) await prisma.academicWeek.deleteMany({ where: { id: { in: [weekId, emptyWeekId].filter((id) => id > 0) } } });
      if (semesterId) await prisma.semester.deleteMany({ where: { id: semesterId } });
      if (yearId) await prisma.academicYear.deleteMany({ where: { id: yearId } });
      if (userId) { await prisma.session.deleteMany({ where: { userId } }); await prisma.user.deleteMany({ where: { id: userId } }); }
    } finally { if (app) await app.close(); }
  });
  const path = (id: number) => `${endpoint}/${id}/lessons`;
  const input = () => ({ groupAcademicYearId: entryId, subgroupId: null, teacherId, disciplineId, classroomId: null, lessonDate: `${first}-09-01`, startTime: '09:00', endTime: '10:30', lessonType: 'LECTURE' });
  function api(method: 'get' | 'post' | 'put' | 'delete', url = path(draftId)) { return request(app.getHttpServer())[method](url).set('Cookie', cookie).set('Origin', origin); }
  async function create() { await api('post').send(input()).expect(201); return prisma.lesson.findFirstOrThrow({ where: { scheduleId: draftId } }); }
  it('INT-242: запрещает анонимный доступ', async () => { await request(app.getHttpServer()).get(path(draftId)).expect(401); await request(app.getHttpServer()).post(path(draftId)).set('Origin', origin).send(input()).expect(401); });
  it('INT-243: защищает изменения от CSRF', async () => { await request(app.getHttpServer()).post(path(draftId)).set('Cookie', cookie).send(input()).expect(403); await request(app.getHttpServer()).put(`${path(draftId)}/1`).set('Cookie', cookie).set('Origin', 'https://invalid.example').send(input()).expect(403); });
  it('INT-244: возвращает контекст и только группы нужного года', async () => { const result = await api('get').expect(200); expect(result.body).toMatchObject({ scheduleId: draftId, startDate: `${first}-09-01`, endDate: `${first}-09-07`, lessons: [], groups: [expect.objectContaining({ id: entryId })], subgroups: expect.arrayContaining([expect.objectContaining({ id: subgroupId }), expect.objectContaining({ id: secondSubgroupId })]) }); });
  it('INT-245: создаёт занятие всей группы без аудитории', async () => { const row = await create(); expect(row).toMatchObject({ scheduleId: draftId, groupAcademicYearId: entryId, subgroupId: null, classroomId: null }); expect(row.startTime.toISOString()).toBe('1970-01-01T09:00:00.000Z'); });
  it('INT-246: сохраняет подгруппу и аудиторию', async () => { await api('post').send({ ...input(), subgroupId, classroomId }).expect(201); expect(await prisma.lesson.findFirstOrThrow({ where: { scheduleId: draftId } })).toMatchObject({ subgroupId, classroomId }); });
  it('INT-247: отклоняет неверную дату и время', async () => { await api('post').send({ ...input(), lessonDate: `${first}-09-31` }).expect(400); await api('post').send({ ...input(), startTime: '11:00' }).expect(400); });
  it('INT-248: отклоняет дату за границей недели', async () => { await api('post').send({ ...input(), lessonDate: `${first}-09-08` }).expect(409); expect(await prisma.lesson.count({ where: { scheduleId: draftId } })).toBe(0); });
  it('INT-249: отклоняет чужую подгруппу', async () => { await api('post').send({ ...input(), subgroupId: foreignSubgroupId }).expect(409); });
  it('INT-250: отклоняет неактивного преподавателя', async () => { await prisma.teacher.update({ where: { id: teacherId }, data: { isActive: false } }); await api('post').send(input()).expect(409); });
  it('INT-251: изменяет занятие черновика', async () => { const row = await create(); await api('put', `${path(draftId)}/${row.id}`).send({ ...input(), startTime: '11:00', endTime: '12:00', lessonType: 'SEMINAR' }).expect(200); expect(await prisma.lesson.findUniqueOrThrow({ where: { id: row.id } })).toMatchObject({ lessonType: 'SEMINAR', startTime: new Date('1970-01-01T11:00:00Z') }); });
  it('INT-252: удаляет занятие черновика', async () => { const row = await create(); await api('delete', `${path(draftId)}/${row.id}`).expect(204); expect(await prisma.lesson.findUnique({ where: { id: row.id } })).toBeNull(); });
  it('INT-253: запрещает изменение и удаление занятия другой версии', async () => { const row = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: publishedId } }); await api('put', `${path(draftId)}/${row.id}`).send(input()).expect(404); await api('delete', `${path(draftId)}/${row.id}`).expect(404); expect(await prisma.lesson.findUnique({ where: { id: row.id } })).not.toBeNull(); });
  it('INT-254: защищает опубликованные и архивные версии', async () => { const row = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: publishedId } }); for (const id of [publishedId, archivedId]) { await api('get', path(id)).expect(409); await api('post', path(id)).send(input()).expect(409); await api('put', `${path(id)}/${row.id}`).send(input()).expect(409); await api('delete', `${path(id)}/${row.id}`).expect(409); } });
  it('INT-255: не выдаёт черновые занятия в публичном API', async () => { const row = await create(); const result = await request(app.getHttpServer()).get(`/api/lessons?academicWeekId=${weekId}`).expect(200); expect(result.body).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: row.id })])); expect(result.body).toHaveLength(1); });

it('INT-256: не смешивает черновик и опубликованную версию одной недели', async () => { await create(); const result = await api('get').expect(200); expect(result.body).toMatchObject({ conflicts: [] }); });
  it('INT-257: возвращает все причины пересечения сохранённых занятий', async () => { await api('post').send({ ...input(), classroomId }).expect(201); await api('post').send({ ...input(), classroomId, startTime: '10:00', endTime: '11:00' }).expect(201); const result = await api('get').expect(200); expect(result.body).toMatchObject({ conflicts: [{ reasons: ['TEACHER', 'CLASSROOM', 'GROUP'] }] }); });
  it('INT-258: находит пересечение всей группы с подгруппой', async () => { await create(); await api('post').send({ ...input(), subgroupId, teacherId: secondTeacherId }).expect(201); const result = await api('get').expect(200); expect(result.body).toMatchObject({ conflicts: [{ reasons: ['GROUP_SUBGROUP'] }] }); });
  it('INT-259: не считает разные подгруппы с разными преподавателями конфликтом', async () => { await api('post').send({ ...input(), subgroupId }).expect(201); await api('post').send({ ...input(), subgroupId: secondSubgroupId, teacherId: secondTeacherId }).expect(201); const result = await api('get').expect(200); expect(result.body).toMatchObject({ conflicts: [] }); });
  it('INT-260: исключает смежные интервалы и другие даты', async () => { await create(); await api('post').send({ ...input(), startTime: '10:30', endTime: '12:00' }).expect(201); await api('post').send({ ...input(), lessonDate: `${first}-09-02` }).expect(201); const result = await api('get').expect(200); expect(result.body).toMatchObject({ conflicts: [] }); });
  it('INT-261: пересчитывает конфликт после изменения и удаления', async () => { const firstRow = await create(); await api('post').send({ ...input(), startTime: '10:00', endTime: '11:00' }).expect(201); const second = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: draftId, id: { not: firstRow.id } } }); const before = await api('get').expect(200); expect(before.body).toMatchObject({ conflicts: [{ lessonId: firstRow.id, otherLessonId: second.id, reasons: ['TEACHER', 'GROUP'] }] }); await api('put', `${path(draftId)}/${second.id}`).send({ ...input(), startTime: '11:00', endTime: '12:00' }).expect(200); const changed = await api('get').expect(200); expect(changed.body).toMatchObject({ conflicts: [] }); await api('put', `${path(draftId)}/${second.id}`).send({ ...input(), startTime: '10:00', endTime: '11:00' }).expect(200); await api('delete', `${path(draftId)}/${second.id}`).expect(204); const deleted = await api('get').expect(200); expect(deleted.body).toMatchObject({ conflicts: [] }); });
});
