import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { getFrontendOrigin } from '../src/auth/frontend-origin';
import { SESSION_COOKIE_NAME } from '../src/auth/session-cookie';

const endpoint = '/api/admin/group-academic-years';
const origin = getFrontendOrigin();

describe('AdminGroupAcademicYears — интеграционное тестирование', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let verified = false;
  let userId = 0; let programId = 0; let groupId = 0; let inactiveId = 0;
  let yearId = 0; let nextYearId = 0; let semesterId = 0; let weekId = 0;
  let scheduleId = 0; let teacherId = 0; let disciplineId = 0; let entryId = 0;
  let cookie: string;
  const input = () => ({ studyGroupId: groupId, academicYearId: yearId, course: 1 });
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication(); await app.init(); prisma = app.get(PrismaService);
    const db = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (db[0]?.name !== 'eds_schedule_test') throw new Error('Разрешена только eds_schedule_test');
    verified = true;
    const prefix = `IT-GAY-${randomUUID()}`;
    userId = (await prisma.user.create({ data: { username: `test-gay-${randomUUID()}`, fullName: 'Тестовый методист', passwordHash: 'unused-test-hash', role: 'ADMIN' } })).id;
    const token = randomBytes(32).toString('hex');
    await prisma.session.create({ data: { userId, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3600000) } });
    cookie = `${SESSION_COOKIE_NAME}=${token}`;
    programId = (await prisma.educationalProgram.create({ data: { name: prefix } })).id;
    groupId = (await prisma.studyGroup.create({ data: { programId, name: `${prefix}-A`, studyForm: 'FULL_TIME' } })).id;
    inactiveId = (await prisma.studyGroup.create({ data: { programId, name: `${prefix}-B`, studyForm: 'PART_TIME', isActive: false } })).id;
    const existing = await prisma.academicYear.findMany();
    let first = 0;
    for (let candidate = 2100; candidate < 9900; candidate += 3) {
      const start = new Date(`${candidate}-09-01`); const end = new Date(`${candidate + 2}-08-31`);
      if (!existing.some((year) => year.startDate <= end && year.endDate >= start || year.name === `${candidate}/${candidate + 1}` || year.name === `${candidate + 1}/${candidate + 2}`)) { first = candidate; break; }
    }
    if (!first) throw new Error('Нет свободных учебных годов для теста');
    const makeYear = (year: number) => ({ name: `${year}/${year + 1}`, startDate: new Date(`${year}-09-01`), endDate: new Date(`${year + 1}-08-31`) });
    yearId = (await prisma.academicYear.create({ data: makeYear(first) })).id;
    nextYearId = (await prisma.academicYear.create({ data: makeYear(first + 1) })).id;
    semesterId = (await prisma.semester.create({ data: { academicYearId: yearId, number: 1, startDate: new Date(`${first}-09-01`), endDate: new Date(`${first + 1}-01-31`) } })).id;
    weekId = (await prisma.academicWeek.create({ data: { semesterId, number: 1, startDate: new Date(`${first}-09-01`), endDate: new Date(`${first}-09-07`) } })).id;
    scheduleId = (await prisma.schedule.create({ data: { academicWeekId: weekId, version: 1, status: 'DRAFT' } })).id;
    teacherId = (await prisma.teacher.create({ data: { lastName: prefix, firstName: 'Тест' } })).id;
    disciplineId = (await prisma.discipline.create({ data: { name: prefix } })).id;
  });
  beforeEach(async () => { entryId = (await prisma.groupAcademicYear.create({ data: input() })).id; });
  afterEach(async () => {
    if (!verified || !groupId || !inactiveId) return;
    if (scheduleId) await prisma.lesson.deleteMany({ where: { scheduleId } });
    await prisma.groupAcademicYear.deleteMany({ where: { studyGroupId: { in: [groupId, inactiveId] } } });
  });
  afterAll(async () => {
    try {
      if (!verified) return;
      if (scheduleId) await prisma.lesson.deleteMany({ where: { scheduleId } });
      if (groupId || inactiveId) await prisma.groupAcademicYear.deleteMany({ where: { studyGroupId: { in: [groupId, inactiveId].filter((id) => id > 0) } } });
      if (scheduleId) await prisma.schedule.deleteMany({ where: { id: scheduleId } });
      if (weekId) await prisma.academicWeek.deleteMany({ where: { id: weekId } });
      if (semesterId) await prisma.semester.deleteMany({ where: { id: semesterId } });
      if (yearId || nextYearId) await prisma.academicYear.deleteMany({ where: { id: { in: [yearId, nextYearId].filter((id) => id > 0) } } });
      if (teacherId) await prisma.teacher.deleteMany({ where: { id: teacherId } });
      if (disciplineId) await prisma.discipline.deleteMany({ where: { id: disciplineId } });
      if (programId) { await prisma.studyGroup.deleteMany({ where: { programId } }); await prisma.educationalProgram.deleteMany({ where: { id: programId } }); }
      if (userId) { await prisma.session.deleteMany({ where: { userId } }); await prisma.user.deleteMany({ where: { id: userId } }); }
    } finally { if (app) await app.close(); }
  });
  function api(method: 'get' | 'post' | 'put' | 'delete', path = endpoint) { return request(app.getHttpServer())[method](path).set('Cookie', cookie).set('Origin', origin); }
  async function linkLesson() {
    const week = await prisma.academicWeek.findUniqueOrThrow({ where: { id: weekId } });
    await prisma.lesson.create({ data: { scheduleId, groupAcademicYearId: entryId, teacherId, disciplineId, lessonDate: week.startDate, startTime: new Date('1970-01-01T09:00:00Z'), endTime: new Date('1970-01-01T10:00:00Z'), lessonType: 'LECTURE' } });
  }

  it('INT-215: запрещает анонимный доступ', async () => {
    for (const method of ['get', 'post', 'put', 'delete'] as const) await request(app.getHttpServer())[method](method === 'put' || method === 'delete' ? `${endpoint}/${entryId}` : endpoint).set('Origin', origin).expect(401);
  });

  it('INT-216: запрещает изменение без доверенного Origin', async () => {
    await request(app.getHttpServer()).post(endpoint).set('Cookie', cookie).send(input()).expect(403); await request(app.getHttpServer()).put(`${endpoint}/${entryId}`).set('Cookie', cookie).set('Origin', 'https://invalid.example').send(input()).expect(403);
  });

  it('INT-217: возвращает список и отдельную запись', async () => {
    const response = await api('get').expect(200); expect(response.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: entryId, ...input() })])); await api('get', `${endpoint}/${entryId}`).expect(200).expect(({ body }) => { expect(body).toMatchObject({ id: entryId, ...input() }); });
  });

  it('INT-218: создаёт запись следующего года без изменения предыдущего', async () => {
    await api('post').send({ ...input(), academicYearId: nextYearId, course: 2 }).expect(201); expect(await prisma.groupAcademicYear.findFirst({ where: { studyGroupId: groupId, academicYearId: nextYearId } })).toMatchObject({ course: 2 }); expect(await prisma.groupAcademicYear.findUnique({ where: { id: entryId } })).toMatchObject({ course: 1 });
  });

  it('INT-219: отклоняет дубликат группы в одном году', async () => {
    await api('post').send({ ...input(), course: 2 }).expect(409); expect(await prisma.groupAcademicYear.count({ where: { studyGroupId: groupId, academicYearId: yearId } })).toBe(1);
  });

  it('INT-220: отклоняет неверный курс и тип идентификатора', async () => {
    for (const data of [{ ...input(), course: 0 }, { ...input(), course: 1.5 }, { ...input(), course: '1' }, { ...input(), studyGroupId: '1' }]) await api('post').send(data).expect(400);
  });

  it('INT-221: отклоняет отсутствующую группу или год', async () => {
    await api('post').send({ ...input(), studyGroupId: 2147483647 }).expect(404); await api('post').send({ ...input(), academicYearId: 2147483647 }).expect(404);
  });

  it('INT-222: запрещает назначение курса неактивной группе', async () => {
    await api('post').send({ ...input(), studyGroupId: inactiveId }).expect(409); expect(await prisma.groupAcademicYear.count({ where: { studyGroupId: inactiveId } })).toBe(0);
  });

  it('INT-223: редактирует курс свободной записи', async () => {
    await api('put', `${endpoint}/${entryId}`).send({ ...input(), course: 2 }).expect(200); expect(await prisma.groupAcademicYear.findUnique({ where: { id: entryId } })).toMatchObject({ course: 2 });
  });

  it('INT-224: не разрешает менять группу или учебный год', async () => {
    for (const data of [{ ...input(), studyGroupId: inactiveId }, { ...input(), academicYearId: nextYearId }]) await api('put', `${endpoint}/${entryId}`).send(data).expect(409); expect(await prisma.groupAcademicYear.findUnique({ where: { id: entryId } })).toMatchObject(input());
  });

  it('INT-225: защищает курс записи с занятием', async () => {
    await linkLesson(); await api('put', `${endpoint}/${entryId}`).send({ ...input(), course: 2 }).expect(409); await api('put', `${endpoint}/${entryId}`).send(input()).expect(200); expect(await prisma.groupAcademicYear.findUnique({ where: { id: entryId } })).toMatchObject({ course: 1 });
  });

  it('INT-226: защищает связанную запись от удаления', async () => {
    await linkLesson(); await api('delete', `${endpoint}/${entryId}`).expect(409); expect(await prisma.groupAcademicYear.findUnique({ where: { id: entryId } })).not.toBeNull();
  });

  it('INT-227: удаляет свободную запись', async () => {
    await api('delete', `${endpoint}/${entryId}`).expect(204); expect(await prisma.groupAcademicYear.findUnique({ where: { id: entryId } })).toBeNull();
  });

  it('INT-228: обрабатывает неверный и отсутствующий идентификатор', async () => {
    await api('get', `${endpoint}/0`).expect(400); await api('get', `${endpoint}/2147483647`).expect(404); await api('put', `${endpoint}/2147483647`).send(input()).expect(404); await api('delete', `${endpoint}/2147483647`).expect(404);
  });
});
