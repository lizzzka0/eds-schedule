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

describe('AdminSchedules — интеграционное тестирование', () => {
  let app: INestApplication<App>; let prisma: PrismaService; let verified = false;
  let userId = 0; let yearId = 0; let semesterId = 0; let weekId = 0; let emptyWeekId = 0;
  let programId = 0; let groupId = 0; let entryId = 0; let teacherId = 0; let disciplineId = 0;
  let publishedId = 0; let archivedId = 0; let first = 0; let cookie: string;
  const prefix = `IT-SCHEDULE-${randomUUID()}`;
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication(); await app.init(); prisma = app.get(PrismaService);
    const db = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (db[0]?.name !== 'eds_schedule_test') throw new Error('Разрешена только eds_schedule_test');
    verified = true;
    userId = (await prisma.user.create({ data: { username: `test-schedule-${randomUUID()}`, fullName: 'Тестовый методист', passwordHash: 'unused-test-hash', role: 'ADMIN' } })).id;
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
  afterEach(async () => { if (verified) await cleanSchedules(true); });
  afterAll(async () => {
    try {
      if (!verified) return;
      await cleanSchedules(false);
      if (entryId) await prisma.groupAcademicYear.deleteMany({ where: { id: entryId } });
      if (groupId) await prisma.studyGroup.deleteMany({ where: { id: groupId } });
      if (programId) await prisma.educationalProgram.deleteMany({ where: { id: programId } });
      if (teacherId) await prisma.teacher.deleteMany({ where: { id: teacherId } });
      if (disciplineId) await prisma.discipline.deleteMany({ where: { id: disciplineId } });
      if (weekId || emptyWeekId) await prisma.academicWeek.deleteMany({ where: { id: { in: [weekId, emptyWeekId].filter((id) => id > 0) } } });
      if (semesterId) await prisma.semester.deleteMany({ where: { id: semesterId } });
      if (yearId) await prisma.academicYear.deleteMany({ where: { id: yearId } });
      if (userId) { await prisma.session.deleteMany({ where: { userId } }); await prisma.user.deleteMany({ where: { id: userId } }); }
    } finally { if (app) await app.close(); }
  });
  async function missingId(kind: 'week' | 'schedule'): Promise<number> {
    for (let id = 2147483647; id > 2147483600; id--) {
      const row = kind === 'week' ? await prisma.academicWeek.findUnique({ where: { id } }) : await prisma.schedule.findUnique({ where: { id } });
      if (!row) return id;
    }
    throw new Error('Нет свободного идентификатора');
  }
  function api(method: 'get' | 'post' | 'delete', path = endpoint) { return request(app.getHttpServer())[method](path).set('Cookie', cookie).set('Origin', origin); }
  it('INT-229: защищает все маршруты от анонимного доступа', async () => { await request(app.getHttpServer()).get(`${endpoint}?academicWeekId=${weekId}`).expect(401); await request(app.getHttpServer()).get(`${endpoint}/${publishedId}`).expect(401); await request(app.getHttpServer()).post(endpoint).set('Origin', origin).send({ academicWeekId: weekId }).expect(401); });

  it('INT-230: защищает создание от CSRF', async () => { await request(app.getHttpServer()).post(endpoint).set('Cookie', cookie).send({ academicWeekId: weekId }).expect(403); await request(app.getHttpServer()).post(endpoint).set('Cookie', cookie).set('Origin', 'https://invalid.example').send({ academicWeekId: weekId }).expect(403); });

  it('INT-231: проверяет обязательный параметр недели и идентификатор версии', async () => { await api('get', endpoint).expect(400); await api('get', `${endpoint}?academicWeekId=0`).expect(400); await api('get', `${endpoint}/x`).expect(400); });

  it('INT-232: возвращает 404 для отсутствующих периода и версии', async () => { const missingWeek = await missingId('week'); const missingSchedule = await missingId('schedule'); await api('get', `${endpoint}?academicWeekId=${missingWeek}`).expect(404); await api('get', `${endpoint}/${missingSchedule}`).expect(404); await api('post').send({ academicWeekId: missingWeek }).expect(404); });

  it('INT-233: возвращает версии выбранной недели по убыванию номера', async () => { const response = await api('get', `${endpoint}?academicWeekId=${weekId}`).expect(200); expect(response.headers['cache-control']).toBe('no-store'); expect(response.body).toEqual([expect.objectContaining({ id: publishedId, version: 2, status: 'PUBLISHED', _count: { lessons: 1 } }), expect.objectContaining({ id: archivedId, version: 1, status: 'ARCHIVED' })]); });

  it('INT-234: возвращает пустой список другой недели', async () => { const response = await api('get', `${endpoint}?academicWeekId=${emptyWeekId}`).expect(200); expect(response.body).toEqual([]); });

  it('INT-235: просматривает опубликованную версию и занятие', async () => { const response = await api('get', `${endpoint}/${publishedId}`).expect(200); expect(response.body).toEqual(expect.objectContaining({ id: publishedId, lessons: [expect.objectContaining({ discipline: { name: prefix }, teacher: expect.objectContaining({ lastName: prefix }), groupAcademicYear: expect.objectContaining({ course: 1 }), classroom: null })] })); });

  it('INT-236: просматривает архивную версию без изменений', async () => { const response = await api('get', `${endpoint}/${archivedId}`).expect(200); expect(response.body).toEqual(expect.objectContaining({ status: 'ARCHIVED', lessons: [] })); });

  it('INT-237: создаёт первую версию и игнорирует авторство и статус из тела', async () => { const response = await api('post').send({ academicWeekId: emptyWeekId, createdById: 999, status: 'PUBLISHED', version: 99 }).expect(201); expect(response.body).toEqual(expect.objectContaining({ academicWeekId: emptyWeekId, version: 1, status: 'DRAFT', createdById: userId, publishedAt: null, publishedById: null, _count: { lessons: 0 } })); const saved = await prisma.schedule.findUniqueOrThrow({ where: { id: Number(response.body.id) } }); expect(saved.createdById).toBe(userId); });

  it('INT-238: создаёт новый черновик после опубликованной версии и не меняет её', async () => { const response = await api('post').send({ academicWeekId: weekId }).expect(201); expect(response.body).toEqual(expect.objectContaining({ version: 3, status: 'DRAFT', _count: { lessons: 1 } })); expect((await prisma.schedule.findUniqueOrThrow({ where: { id: publishedId } })).status).toBe('PUBLISHED'); await api('get', `${endpoint}/${Number(response.body.id)}`).expect(200); });

  it('INT-239: отклоняет повторное создание черновика и неверное тело', async () => { await api('post').send({ academicWeekId: 0 }).expect(400); await api('post').send({ academicWeekId: '1' }).expect(400); await api('post').send({ academicWeekId: emptyWeekId }).expect(201); await api('post').send({ academicWeekId: emptyWeekId }).expect(409); expect(await prisma.schedule.count({ where: { academicWeekId: emptyWeekId, status: 'DRAFT' } })).toBe(1); });

  it('INT-240: согласует параллельное создание черновиков', async () => { const results = await Promise.all([api('post').send({ academicWeekId: emptyWeekId }), api('post').send({ academicWeekId: emptyWeekId })]); expect(results.map((item) => item.status).sort((a, b) => a - b)).toEqual([201, 409]); expect(await prisma.schedule.count({ where: { academicWeekId: emptyWeekId, status: 'DRAFT' } })).toBe(1); });

  it('INT-241: не раскрывает черновые занятия в публичном API', async () => { const result = await api('post').send({ academicWeekId: weekId }).expect(201); const draftId = Number(result.body.id); const detail = await api('get', `${endpoint}/${draftId}`).expect(200); expect(detail.body.lessons).toHaveLength(1); const publicResponse = await request(app.getHttpServer()).get(`/api/lessons?academicWeekId=${weekId}`).expect(200); expect(publicResponse.body).toHaveLength(1); const source = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: publishedId } }); expect(publicResponse.body).toEqual([expect.objectContaining({ id: source.id })]); });

  it('INT-262: требует авторизацию и CSRF при публикации', async () => {
    await request(app.getHttpServer()).post(`${endpoint}/${publishedId}/publish`).set('Origin', origin).expect(401);
    await request(app.getHttpServer()).post(`${endpoint}/${publishedId}/publish`).set('Cookie', cookie).expect(403);
  });
  it('INT-263: не публикует пустой черновик', async () => {
    const result = await api('post').send({ academicWeekId: emptyWeekId }).expect(201); const id = Number(result.body.id);
    await api('post', `${endpoint}/${id}/publish`).expect(409);
    expect((await prisma.schedule.findUniqueOrThrow({ where: { id } })).status).toBe('DRAFT');
  });
  it('INT-264: не заменяет действующую версию при конфликтах', async () => {
    const result = await api('post').send({ academicWeekId: weekId }).expect(201); const id = Number(result.body.id);
    await addLesson(id); await api('post', `${endpoint}/${id}/publish`).expect(409);
    expect((await prisma.schedule.findUniqueOrThrow({ where: { id: publishedId } })).status).toBe('PUBLISHED');
    expect((await prisma.schedule.findUniqueOrThrow({ where: { id } })).status).toBe('DRAFT');
  });
  it('INT-265: заменяет публикацию, сохраняет архив и меняет публичную выдачу', async () => {
    const result = await api('post').send({ academicWeekId: weekId }).expect(201); const id = Number(result.body.id);
    try {
      const copied = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: id } });
      const response = await api('post', `${endpoint}/${id}/publish`).expect(201);
      expect(response.body).toEqual(expect.objectContaining({ id, status: 'PUBLISHED', publishedById: userId, _count: { lessons: 1 } }));
      expect((await prisma.schedule.findUniqueOrThrow({ where: { id: publishedId } })).status).toBe('ARCHIVED');
      expect(await prisma.lesson.count({ where: { scheduleId: publishedId } })).toBe(1);
      expect(await prisma.schedule.count({ where: { academicWeekId: weekId, status: 'PUBLISHED' } })).toBe(1);
      const publicResponse = await request(app.getHttpServer()).get(`/api/lessons?academicWeekId=${weekId}`).expect(200);
      expect(publicResponse.body).toEqual([expect.objectContaining({ id: copied.id })]);
      await api('post', `${endpoint}/${id}/publish`).expect(409);
    } finally {
      // Восстанавливаем только собственные тестовые записи для независимости сценариев.
      await prisma.lesson.deleteMany({ where: { scheduleId: id } }); await prisma.schedule.deleteMany({ where: { id } });
      await prisma.schedule.update({ where: { id: publishedId }, data: { status: 'PUBLISHED' } });
    }
  });
  it('INT-266: защищает копирование и проверяет параметры', async () => {
    const path = `${endpoint}/copy/${weekId}/${emptyWeekId}`;
    await request(app.getHttpServer()).post(path).set('Origin', origin).expect(401);
    await request(app.getHttpServer()).post(path).set('Cookie', cookie).expect(403);
    await api('post', `${endpoint}/copy/0/${emptyWeekId}`).expect(400);
    await api('post', `${endpoint}/copy/${weekId}/${weekId}`).expect(409);
  });
  it('INT-267: копирует опубликованные занятия со сдвигом дат и без публикации', async () => {
    const original = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: publishedId } });
    const response = await api('post', `${endpoint}/copy/${weekId}/${emptyWeekId}`).expect(201);
    const id = Number(response.body.id);
    expect(response.body).toEqual(expect.objectContaining({ academicWeekId: emptyWeekId, status: 'DRAFT', createdById: userId, _count: { lessons: 1 } }));
    const copied = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: id } });
    expect(copied.id).not.toBe(original.id); expect(copied.lessonDate).toEqual(new Date(`${first}-09-08`));
    expect(copied.startTime).toEqual(original.startTime); expect(copied.endTime).toEqual(original.endTime); expect(copied.groupAcademicYearId).toBe(original.groupAcademicYearId); expect(copied.teacherId).toBe(original.teacherId); expect(copied.disciplineId).toBe(original.disciplineId); expect(copied.classroomId).toBe(original.classroomId); expect(copied.subgroupId).toBe(original.subgroupId); expect(copied.lessonType).toBe(original.lessonType);
    expect((await prisma.schedule.findUniqueOrThrow({ where: { id: publishedId } })).status).toBe('PUBLISHED');
    const publicResponse = await request(app.getHttpServer()).get(`/api/lessons?academicWeekId=${emptyWeekId}`).expect(200); expect(publicResponse.body).toEqual([]);
  });
  it('INT-268: не перезаписывает черновик целевой недели', async () => {
    const draft = await api('post').send({ academicWeekId: emptyWeekId }).expect(201);
    await api('post', `${endpoint}/copy/${weekId}/${emptyWeekId}`).expect(409);
    expect(await prisma.schedule.count({ where: { academicWeekId: emptyWeekId } })).toBe(1);
    expect(await prisma.lesson.count({ where: { scheduleId: Number(draft.body.id) } })).toBe(0);
  });
  it('INT-269: не создаёт два черновика при одновременном копировании', async () => {
    const path = `${endpoint}/copy/${weekId}/${emptyWeekId}`;
    const results = await Promise.all([api('post', path), api('post', path)]);
    expect(results.map((item) => item.status).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await prisma.schedule.count({ where: { academicWeekId: emptyWeekId, status: 'DRAFT' } })).toBe(1);
  });

  it('INT-270: защищает удаление авторизацией, CSRF и проверкой идентификатора', async () => {
    for (const path of [`${endpoint}/${publishedId}`, `${endpoint}/week/${weekId}`]) {
      await request(app.getHttpServer()).delete(path).set('Origin', origin).expect(401);
      await request(app.getHttpServer()).delete(path).set('Cookie', cookie).expect(403);
    }
    await api('delete', `${endpoint}/0`).expect(400); await api('delete', `${endpoint}/week/x`).expect(400);
  });
  it('INT-271: отменяет черновик с занятиями, сохраняя опубликованную и архивную версии', async () => {
    const created = await api('post').send({ academicWeekId: weekId }).expect(201); const id = Number(created.body.id);
    expect(await prisma.lesson.count({ where: { scheduleId: id } })).toBe(1);
    await api('delete', `${endpoint}/${id}`).expect(204);
    expect(await prisma.lesson.count({ where: { scheduleId: id } })).toBe(0);
    expect(await prisma.schedule.findUnique({ where: { id } })).toBeNull();
    expect((await prisma.schedule.findUniqueOrThrow({ where: { id: publishedId } })).status).toBe('PUBLISHED');
    expect((await prisma.schedule.findUniqueOrThrow({ where: { id: archivedId } })).status).toBe('ARCHIVED');
    await api('delete', `${endpoint}/${id}`).expect(404);
  });
  it('INT-272: не удаляет опубликованную, архивную версию или расписание будущей недели', async () => {
    await api('delete', `${endpoint}/${publishedId}`).expect(409);
    await api('delete', `${endpoint}/${archivedId}`).expect(409);
    await api('delete', `${endpoint}/week/${weekId}`).expect(409);
    expect(await prisma.schedule.count({ where: { academicWeekId: weekId } })).toBe(2);
    expect(await prisma.lesson.count({ where: { scheduleId: publishedId } })).toBe(1);
  });
  it('INT-273: удаляет все версии и занятия прошлой недели, сохраняя периоды и справочники', async () => {
    const existing = await prisma.academicYear.findMany();
    let pastYear = 0;
    for (let candidate = 2000; candidate < 2020; candidate++) {
      const start = new Date(`${candidate}-09-01`); const finish = new Date(`${candidate + 1}-08-31`);
      if (!existing.some((year) => (year.startDate <= finish && year.endDate >= start) || year.name === `${candidate}/${candidate + 1}`)) { pastYear = candidate; break; }
    }
    if (!pastYear) throw new Error('Нет свободного прошлого учебного года');
    let y = 0; let s = 0; let w = 0; let g = 0;
    const ids: number[] = [];
    try {
      y = (await prisma.academicYear.create({ data: { name: `${pastYear}/${pastYear + 1}`, startDate: new Date(`${pastYear}-09-01`), endDate: new Date(`${pastYear + 1}-08-31`) } })).id;
      s = (await prisma.semester.create({ data: { academicYearId: y, number: 1, startDate: new Date(`${pastYear}-09-01`), endDate: new Date(`${pastYear + 1}-01-31`) } })).id;
      w = (await prisma.academicWeek.create({ data: { semesterId: s, number: 1, startDate: new Date(`${pastYear}-09-01`), endDate: new Date(`${pastYear}-09-07`) } })).id;
      g = (await prisma.groupAcademicYear.create({ data: { studyGroupId: groupId, academicYearId: y, course: 1 } })).id;
      const stamp = new Date(`${pastYear}-08-31T00:00:00Z`);
      for (const [index, status] of (['ARCHIVED', 'PUBLISHED', 'DRAFT'] as const).entries()) {
        const id = (await prisma.schedule.create({ data: { academicWeekId: w, version: index + 1, status, createdAt: stamp, createdById: userId, publishedAt: status === 'DRAFT' ? null : stamp, publishedById: status === 'DRAFT' ? null : userId } })).id;
        ids.push(id);
        await prisma.lesson.create({ data: { scheduleId: id, groupAcademicYearId: g, teacherId, disciplineId, lessonDate: new Date(`${pastYear}-09-01`), startTime: new Date('1970-01-01T09:00:00Z'), endTime: new Date('1970-01-01T10:00:00Z'), lessonType: 'LECTURE' } });
      }
      await api('delete', `${endpoint}/week/${w}`).expect(204);
      expect(await prisma.schedule.count({ where: { academicWeekId: w } })).toBe(0);
      expect(await prisma.lesson.count({ where: { scheduleId: { in: ids } } })).toBe(0);
      expect(await prisma.academicWeek.findUnique({ where: { id: w } })).not.toBeNull();
      expect(await prisma.groupAcademicYear.findUnique({ where: { id: g } })).not.toBeNull();
      expect(await prisma.teacher.findUnique({ where: { id: teacherId } })).not.toBeNull();
      expect((await prisma.schedule.findUniqueOrThrow({ where: { id: publishedId } })).status).toBe('PUBLISHED');
      const publicResponse = await request(app.getHttpServer()).get(`/api/lessons?academicWeekId=${w}`).expect(200);
      expect(publicResponse.body).toEqual([]);
      await api('delete', `${endpoint}/week/${w}`).expect(204);
    } finally {
      if (ids.length) { await prisma.lesson.deleteMany({ where: { scheduleId: { in: ids } } }); await prisma.schedule.deleteMany({ where: { id: { in: ids } } }); }
      if (g) await prisma.groupAcademicYear.deleteMany({ where: { id: g } });
      if (w) await prisma.academicWeek.deleteMany({ where: { id: w } });
      if (s) await prisma.semester.deleteMany({ where: { id: s } });
      if (y) await prisma.academicYear.deleteMany({ where: { id: y } });
    }
  });
  it('INT-274: сохраняет действующую публикацию при деактивации преподавателя черновика', async () => {
    const response = await api('post').send({ academicWeekId: weekId }).expect(201);
    const id = Number(response.body.id);
    const original = await prisma.lesson.findFirstOrThrow({ where: { scheduleId: publishedId } });
    try {
      await prisma.teacher.update({ where: { id: teacherId }, data: { isActive: false } });
      await api('post', `${endpoint}/${id}/publish`).expect(409);
      expect((await prisma.schedule.findUniqueOrThrow({ where: { id } })).status).toBe('DRAFT');
      expect((await prisma.schedule.findUniqueOrThrow({ where: { id: publishedId } })).status).toBe('PUBLISHED');
      expect(await prisma.lesson.count({ where: { scheduleId: id } })).toBe(1);
      expect(await prisma.lesson.findUnique({ where: { id: original.id } })).not.toBeNull();
    } finally {
      await prisma.teacher.update({ where: { id: teacherId }, data: { isActive: true } });
    }
  });
});
