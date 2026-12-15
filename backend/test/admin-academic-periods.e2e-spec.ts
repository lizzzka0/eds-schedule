import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { getFrontendOrigin } from '../src/auth/frontend-origin';
import { SESSION_COOKIE_NAME } from '../src/auth/session-cookie';

const years = '/api/admin/academic-years';
const semesters = '/api/admin/semesters';
const weeks = '/api/admin/academic-weeks';
const origin = getFrontendOrigin();

describe('AdminAcademicPeriods — интеграционное тестирование', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let verified = false;
  let userId = 0;
  let cookie: string;
  let firstYear = 0;
  let yearId = 0;
  let semesterId = 0;
  let weekId = 0;
  let names: string[] = [];
  const date = (year: number, suffix: string) => `${year}-${suffix}`;
  const yearInput = (offset = 0) => ({ name: `${firstYear + offset}/${firstYear + offset + 1}`, startDate: date(firstYear + offset, '09-01'), endDate: date(firstYear + offset + 1, '08-31') });
  const semesterInput = (number = 1) => ({ academicYearId: yearId, number, startDate: date(firstYear, '09-01'), endDate: date(firstYear + 1, '01-31') });
  const weekInput = (number = 1) => ({ semesterId, number, startDate: date(firstYear, '09-01'), endDate: date(firstYear, '09-07') });
  const toDates = <T extends { startDate: string; endDate: string }>(data: T) => ({ ...data, startDate: new Date(data.startDate), endDate: new Date(data.endDate) });

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication(); await app.init(); prisma = app.get(PrismaService);
    const db = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (db[0]?.name !== 'eds_schedule_test') throw new Error('Разрешена только eds_schedule_test');
    verified = true;
    const user = await prisma.user.create({ data: { username: `test-periods-${randomUUID()}`, fullName: 'Тестовый методист', passwordHash: 'unused-test-hash', role: 'ADMIN' } });
    userId = user.id;
    const token = randomBytes(32).toString('hex');
    await prisma.session.create({ data: { userId, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3600000) } });
    cookie = `${SESSION_COOKIE_NAME}=${token}`;
  });
  beforeEach(async () => {
    names = []; yearId = 0; semesterId = 0; weekId = 0;
    const existing = await prisma.academicYear.findMany();
    for (let candidate = 2100; candidate < 9900; candidate += 4) {
      const start = new Date(`${candidate}-09-01`); const end = new Date(`${candidate + 3}-08-31`);
      const candidates = [`${candidate}/${candidate + 1}`, `${candidate + 2}/${candidate + 3}`];
      if (!existing.some((year) => candidates.includes(year.name) || (year.startDate <= end && year.endDate >= start))) {
        firstYear = candidate; names = candidates; break;
      }
    }
    if (!names.length) throw new Error('Нет свободного диапазона для тестовых периодов');
    yearId = (await prisma.academicYear.create({ data: toDates(yearInput()) })).id;
    semesterId = (await prisma.semester.create({ data: toDates(semesterInput()) })).id;
    weekId = (await prisma.academicWeek.create({ data: toDates(weekInput()) })).id;
  });
  afterEach(async () => {
    if (!verified || !names.length) return;
    const fixtureYears = await prisma.academicYear.findMany({ where: { name: { in: names } }, select: { id: true } });
    const yids = fixtureYears.map((row) => row.id);
    const fixtureSemesters = await prisma.semester.findMany({ where: { academicYearId: { in: yids } }, select: { id: true } });
    const sids = fixtureSemesters.map((row) => row.id);
    const fixtureWeeks = await prisma.academicWeek.findMany({ where: { semesterId: { in: sids } }, select: { id: true } });
    const wids = fixtureWeeks.map((row) => row.id);
    await prisma.schedule.deleteMany({ where: { academicWeekId: { in: wids } } });
    await prisma.academicWeek.deleteMany({ where: { id: { in: wids } } });
    await prisma.semester.deleteMany({ where: { id: { in: sids } } });
    await prisma.academicYear.deleteMany({ where: { id: { in: yids } } });
  });
  afterAll(async () => {
    try { if (verified && userId) { await prisma.session.deleteMany({ where: { userId } }); await prisma.user.deleteMany({ where: { id: userId } }); } }
    finally { if (app) await app.close(); }
  });
  function api(method: 'get' | 'post' | 'put' | 'delete', path: string) {
    return request(app.getHttpServer())[method](path).set('Cookie', cookie).set('Origin', origin);
  }
  it('INT-187: защищает все три справочника от анонимного доступа', async () => {
    for (const path of [years, semesters, weeks]) { await request(app.getHttpServer()).get(path).expect(401); await request(app.getHttpServer()).post(path).set('Origin', origin).send({}).expect(401); }
  });

  it('INT-188: защищает изменяющие запросы от CSRF', async () => {
    for (const path of [years, semesters, weeks]) { await request(app.getHttpServer()).post(path).set('Cookie', cookie).send({}).expect(403); await request(app.getHttpServer()).post(path).set('Cookie', cookie).set('Origin', 'https://invalid.example').send({}).expect(403); }
  });

  it('INT-189: возвращает учебные годы и отдельную запись', async () => {
    const response = await api('get', years).expect(200); expect(response.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: yearId, name: yearInput().name })])); await api('get', `${years}/${yearId}`).expect(200);
  });

  it('INT-190: создаёт учебный год и сохраняет даты', async () => {
    await api('post', years).send(yearInput(2)).expect(201); expect(await prisma.academicYear.findUnique({ where: { name: yearInput(2).name } })).toMatchObject(toDates(yearInput(2)));
  });

  it('INT-191: отклоняет дубликат учебного года', async () => {
    await api('post', years).send(yearInput()).expect(409);
  });

  it('INT-192: отклоняет некорректное название и дату', async () => {
    await api('post', years).send({ ...yearInput(2), name: 'не год' }).expect(400); await api('post', years).send({ ...yearInput(2), startDate: date(firstYear + 2, '02-30') }).expect(400);
  });

  it('INT-193: редактирует границы учебного года', async () => {
    const data = { ...yearInput(), endDate: date(firstYear + 1, '07-31') }; await api('put', `${years}/${yearId}`).send(data).expect(200); expect(await prisma.academicYear.findUnique({ where: { id: yearId } })).toMatchObject(toDates(data));
  });

  it('INT-194: запрещает сужение года за границы семестра', async () => {
    await api('put', `${years}/${yearId}`).send({ ...yearInput(), startDate: date(firstYear, '09-02') }).expect(409);
  });

  it('INT-195: запрещает удаление года со связанными семестрами', async () => {
    await api('delete', `${years}/${yearId}`).expect(409); expect(await prisma.academicYear.findUnique({ where: { id: yearId } })).not.toBeNull();
  });

  it('INT-196: возвращает семестры с привязкой к учебному году', async () => {
    const response = await api('get', semesters).expect(200); expect(response.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: semesterId, academicYearId: yearId })])); await api('get', `${semesters}/${semesterId}`).expect(200);
  });

  it('INT-197: создаёт второй семестр с корректными границами', async () => {
    const data = { ...semesterInput(2), startDate: date(firstYear + 1, '02-01'), endDate: date(firstYear + 1, '08-31') }; await api('post', semesters).send(data).expect(201); expect(await prisma.semester.findFirst({ where: { academicYearId: yearId, number: 2 } })).toMatchObject(toDates(data));
  });

  it('INT-198: отклоняет пересекающиеся семестры', async () => {
    await api('post', semesters).send(semesterInput(2)).expect(409);
  });

  it('INT-199: отклоняет одинаковые номера семестров даже без пересечения', async () => {
    await api('post', semesters).send({ ...semesterInput(), startDate: date(firstYear + 1, '02-01'), endDate: date(firstYear + 1, '08-31') }).expect(409);
  });

  it('INT-200: отклоняет семестр вне года и неизвестного родителя', async () => {
    await api('post', semesters).send({ ...semesterInput(), startDate: date(firstYear, '08-31') }).expect(409); await api('post', semesters).send({ ...semesterInput(), academicYearId: 2147483647 }).expect(404);
  });

  it('INT-201: редактирует семестр без нарушения границ недель', async () => {
    const data = { ...semesterInput(), endDate: date(firstYear + 1, '01-20') }; await api('put', `${semesters}/${semesterId}`).send(data).expect(200); expect(await prisma.semester.findUnique({ where: { id: semesterId } })).toMatchObject(toDates(data));
  });

  it('INT-202: запрещает сужение семестра за границы недели', async () => {
    await api('put', `${semesters}/${semesterId}`).send({ ...semesterInput(), startDate: date(firstYear, '09-02') }).expect(409);
  });

  it('INT-203: запрещает перенос семестра в другой год', async () => {
    const other = await prisma.academicYear.create({ data: toDates(yearInput(2)) }); await api('put', `${semesters}/${semesterId}`).send({ ...semesterInput(), academicYearId: other.id }).expect(409);
  });

  it('INT-204: запрещает удаление семестра с неделями', async () => {
    await api('delete', `${semesters}/${semesterId}`).expect(409);
  });

  it('INT-205: возвращает учебные недели с родителем', async () => {
    const response = await api('get', weeks).expect(200); expect(response.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: weekId, semesterId })])); await api('get', `${weeks}/${weekId}`).expect(200);
  });

  it('INT-206: создаёт неделю и отображает её в публичном API', async () => {
    const data = { ...weekInput(2), startDate: date(firstYear, '09-08'), endDate: date(firstYear, '09-14') }; await api('post', weeks).send(data).expect(201); const stored = await prisma.academicWeek.findFirstOrThrow({ where: { semesterId, number: 2 } }); const response = await request(app.getHttpServer()).get('/api/academic-weeks').expect(200); expect(response.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: stored.id, startDate: data.startDate, hasPublishedSchedule: false })]));
  });

  it('INT-207: отклоняет пересечение недель по граничной дате', async () => {
    await api('post', weeks).send({ ...weekInput(2), startDate: date(firstYear, '09-07'), endDate: date(firstYear, '09-14') }).expect(409);
  });

  it('INT-208: отклоняет одинаковый номер недели без пересечения', async () => {
    await api('post', weeks).send({ ...weekInput(), startDate: date(firstYear, '09-08'), endDate: date(firstYear, '09-14') }).expect(409);
  });

  it('INT-209: отклоняет неделю вне семестра и неизвестного родителя', async () => {
    await api('post', weeks).send({ ...weekInput(), startDate: date(firstYear, '08-31') }).expect(409); await api('post', weeks).send({ ...weekInput(), semesterId: 2147483647 }).expect(404);
  });

  it('INT-210: редактирует свободную учебную неделю', async () => {
    const data = { ...weekInput(), endDate: date(firstYear, '09-06') }; await api('put', `${weeks}/${weekId}`).send(data).expect(200); expect(await prisma.academicWeek.findUnique({ where: { id: weekId } })).toMatchObject(toDates(data));
  });

  it('INT-211: запрещает перенос недели в другой семестр', async () => {
    const other = await prisma.semester.create({ data: toDates({ ...semesterInput(2), startDate: date(firstYear + 1, '02-01'), endDate: date(firstYear + 1, '08-31') }) }); await api('put', `${weeks}/${weekId}`).send({ ...weekInput(), semesterId: other.id }).expect(409);
  });

  it('INT-212: защищает неделю с существующей версией расписания', async () => {
    await prisma.schedule.create({ data: { academicWeekId: weekId, version: 1, status: 'DRAFT' } }); await api('put', `${weeks}/${weekId}`).send({ ...weekInput(), number: 2 }).expect(409); await api('delete', `${weeks}/${weekId}`).expect(409); await api('put', `${weeks}/${weekId}`).send(weekInput()).expect(200);
  });

  it('INT-213: удаляет свободные периоды в обратном порядке', async () => {
    await api('delete', `${weeks}/${weekId}`).expect(204); await api('delete', `${semesters}/${semesterId}`).expect(204); await api('delete', `${years}/${yearId}`).expect(204); expect(await prisma.academicYear.findUnique({ where: { id: yearId } })).toBeNull();
  });

  it('INT-214: отклоняет неверные и отсутствующие идентификаторы', async () => {
    for (const path of [years, semesters, weeks]) { await api('get', `${path}/0`).expect(400); await api('delete', `${path}/2147483648`).expect(400); await api('get', `${path}/2147483647`).expect(404); }
  });

});
