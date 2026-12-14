import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { getFrontendOrigin } from '../src/auth/frontend-origin';
import { SESSION_COOKIE_NAME } from '../src/auth/session-cookie';

const groups = '/api/admin/study-groups';
const subgroups = '/api/admin/subgroups';
const origin = getFrontendOrigin();

describe('AdminStudyGroups — интеграционное тестирование', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let verified = false;
  let userId = 0;
  let programId = 0;
  let groupId = 0;
  let secondGroupId = 0;
  let subgroupId = 0;
  let cookie: string;
  let prefix: string;
  const groupData = (name = `${prefix}Группа`) => ({ programId, name, studyForm: 'FULL_TIME', isActive: true });
  const subgroupData = (name = `${prefix}Подгруппа`) => ({ studyGroupId: groupId, name, isActive: true });

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    const db = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (db[0]?.name !== 'eds_schedule_test') throw new Error('Разрешена только eds_schedule_test');
    verified = true;
    const user = await prisma.user.create({ data: { username: `test-groups-${randomUUID()}`, fullName: 'Тестовый методист', passwordHash: 'unused-test-hash', role: 'ADMIN' } });
    userId = user.id;
    // Авторизация здесь проверяется реальным AuthGuard; вход уже покрыт отдельным набором тестов.
    const token = randomBytes(32).toString('hex');
    await prisma.session.create({ data: { userId, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3600000) } });
    cookie = `${SESSION_COOKIE_NAME}=${token}`;
  });

  beforeEach(async () => {
    prefix = `IT-GROUP-${randomUUID()}-`;
    programId = 0;
    const program = await prisma.educationalProgram.create({ data: { name: prefix } });
    programId = program.id;
    const group = await prisma.studyGroup.create({ data: { ...groupData(), studyForm: 'FULL_TIME' } });
    groupId = group.id;
    const second = await prisma.studyGroup.create({ data: { ...groupData(`${prefix}Вторая`), studyForm: 'PART_TIME' } });
    secondGroupId = second.id;
    const subgroup = await prisma.subgroup.create({ data: subgroupData() });
    subgroupId = subgroup.id;
  });

  afterEach(async () => {
    if (!verified || programId === 0) return;
    const entries = await prisma.studyGroup.findMany({ where: { programId }, select: { id: true } });
    const ids = entries.map((entry) => entry.id);
    await prisma.subgroup.deleteMany({ where: { studyGroupId: { in: ids } } });
    await prisma.studyGroup.deleteMany({ where: { programId } });
    await prisma.educationalProgram.deleteMany({ where: { id: programId } });
  });

  afterAll(async () => {
    try {
      if (verified && userId) {
        await prisma.session.deleteMany({ where: { userId } });
        await prisma.user.deleteMany({ where: { id: userId } });
      }
    } finally { if (app) await app.close(); }
  });

  function api(method: 'get' | 'post' | 'put' | 'delete', path: string) {
    return request(app.getHttpServer())[method](path).set('Cookie', cookie).set('Origin', origin);
  }
  it('INT-165: защищает оба справочника от анонимного доступа', async () => {
    for (const path of [groups, subgroups]) {
      await request(app.getHttpServer()).get(path).expect(401);
      await request(app.getHttpServer()).post(path).set('Origin', origin).send({}).expect(401);
    }
  });

  it('INT-166: отклоняет изменяющие запросы без доверенного Origin', async () => {
    for (const path of [groups, subgroups]) {
      await request(app.getHttpServer()).post(path).set('Cookie', cookie).send({}).expect(403);
      await request(app.getHttpServer()).post(path).set('Cookie', cookie).set('Origin', 'https://invalid.example').send({}).expect(403);
    }
  });

  it('INT-167: возвращает список групп и отдельную запись', async () => {
    const result = await api('get', groups).expect(200);
    expect(result.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: groupId, programId })]));
    await api('get', `${groups}/${groupId}`).expect(200).expect(({ body }) => { expect(body).toMatchObject({ id: groupId, programId }); });
  });

  it('INT-168: создаёт группу с нормализованным названием', async () => {
    await api('post', groups).send(groupData(`  ${prefix}Новая  `)).expect(201);
    const stored = await prisma.studyGroup.findFirst({ where: { programId, name: `${prefix}Новая` } });
    expect(stored).toMatchObject({ studyForm: 'FULL_TIME', isActive: true });
  });

  it('INT-169: отклоняет неверные данные группы', async () => {
    for (const input of [{ ...groupData(), name: ' ' }, { ...groupData(), studyForm: 'OTHER' }, { ...groupData(), isActive: 'true' }, { ...groupData(), programId: '1' }]) await api('post', groups).send(input).expect(400);
  });

  it('INT-170: возвращает 404 для неизвестной программы', async () => {
    await api('post', groups).send({ ...groupData(), programId: 2147483647 }).expect(404);
  });

  it('INT-171: редактирует группу и её форму обучения', async () => {
    await api('put', `${groups}/${groupId}`).send({ ...groupData(`${prefix}Изменена`), studyForm: 'PART_TIME' }).expect(200);
    expect(await prisma.studyGroup.findUnique({ where: { id: groupId } })).toMatchObject({ name: `${prefix}Изменена`, studyForm: 'PART_TIME' });
  });

  it('INT-172: скрывает неактивную группу в публичном справочнике', async () => {
    await api('put', `${groups}/${groupId}`).send({ ...groupData(), isActive: false }).expect(200);
    const publicResult = await request(app.getHttpServer()).get('/api/study-groups').expect(200);
    expect(publicResult.body).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: groupId })]));
    await api('get', `${groups}/${groupId}`).expect(200).expect(({ body }) => { expect(body).toMatchObject({ isActive: false }); });
  });

  it('INT-173: запрещает удаление группы с подгруппой', async () => {
    await api('delete', `${groups}/${groupId}`).expect(409);
    expect(await prisma.studyGroup.findUnique({ where: { id: groupId } })).not.toBeNull();
  });

  it('INT-174: удаляет свободную группу', async () => {
    await api('delete', `${groups}/${secondGroupId}`).expect(204);
    expect(await prisma.studyGroup.findUnique({ where: { id: secondGroupId } })).toBeNull();
  });

  it('INT-175: получает подгруппы и отдельную запись', async () => {
    const result = await api('get', subgroups).expect(200);
    expect(result.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: subgroupId, studyGroupId: groupId })]));
    await api('get', `${subgroups}/${subgroupId}`).expect(200);
  });

  it('INT-176: создаёт подгруппу и сохраняет связь', async () => {
    await api('post', subgroups).send(subgroupData(`${prefix}Новая`)).expect(201);
    expect(await prisma.subgroup.findFirst({ where: { studyGroupId: groupId, name: `${prefix}Новая` } })).not.toBeNull();
  });

  it('INT-177: запрещает дубликат подгруппы в одной группе', async () => {
    await api('post', subgroups).send(subgroupData()).expect(409);
  });

  it('INT-178: разрешает одинаковые наименования в разных группах', async () => {
    await api('post', subgroups).send({ ...subgroupData(), studyGroupId: secondGroupId }).expect(201);
  });

  it('INT-179: отклоняет неверные данные или отсутствующего родителя', async () => {
    await api('post', subgroups).send({ ...subgroupData(), studyGroupId: 2147483647 }).expect(404);
    await api('post', subgroups).send({ ...subgroupData(), name: '' }).expect(400);
  });

  it('INT-180: редактирует и деактивирует подгруппу', async () => {
    await api('put', `${subgroups}/${subgroupId}`).send({ ...subgroupData(`${prefix}Изменена`), isActive: false }).expect(200);
    expect(await prisma.subgroup.findUnique({ where: { id: subgroupId } })).toMatchObject({ name: `${prefix}Изменена`, isActive: false, studyGroupId: groupId });
  });

  it('INT-181: запрещает перенос подгруппы между группами', async () => {
    await api('put', `${subgroups}/${subgroupId}`).send({ ...subgroupData(), studyGroupId: secondGroupId }).expect(409);
    expect(await prisma.subgroup.findUnique({ where: { id: subgroupId } })).toMatchObject({ studyGroupId: groupId });
  });

  it('INT-182: удаляет свободную подгруппу', async () => {
    await api('delete', `${subgroups}/${subgroupId}`).expect(204);
    expect(await prisma.subgroup.findUnique({ where: { id: subgroupId } })).toBeNull();
  });

  it('INT-183: отклоняет неверные и отсутствующие ID', async () => {
    for (const path of [groups, subgroups]) {
      await api('get', `${path}/01`).expect(400);
      await api('get', `${path}/2147483648`).expect(400);
      await api('get', `${path}/2147483647`).expect(404);
      await api('delete', `${path}/2147483647`).expect(404);
    }
  });

  it('INT-184: не отдаёт административные записи из кеша', async () => {
    await api('get', groups).expect('Cache-Control', 'no-store');
    await api('get', subgroups).expect('Cache-Control', 'no-store');
  });

  it('INT-185: запрещает удаление группы с записью учебного года', async () => {
    await api('delete', `${subgroups}/${subgroupId}`).expect(204);
    const year = await prisma.academicYear.findFirst();
    if (!year) throw new Error('В тестовой базе отсутствуют демонстрационные учебные годы');
    const link = await prisma.groupAcademicYear.create({ data: { studyGroupId: groupId, academicYearId: year.id, course: 1 } });
    try { await api('delete', `${groups}/${groupId}`).expect(409); }
    finally { await prisma.groupAcademicYear.delete({ where: { id: link.id } }); }
  });

  it('INT-186: защищает подгруппу со связанным занятием', async () => {
    const sample = await prisma.lesson.findFirst({ include: { groupAcademicYear: true } });
    if (!sample) throw new Error('В тестовой базе отсутствуют демонстрационные занятия');
    const link = await prisma.groupAcademicYear.create({ data: { studyGroupId: groupId, academicYearId: sample.groupAcademicYear.academicYearId, course: 1 } });
    let lessonId = 0;
    try {
      const lesson = await prisma.lesson.create({ data: {
        scheduleId: sample.scheduleId, groupAcademicYearId: link.id, subgroupId,
        teacherId: sample.teacherId, disciplineId: sample.disciplineId, classroomId: sample.classroomId,
        lessonDate: sample.lessonDate, startTime: sample.startTime, endTime: sample.endTime, lessonType: sample.lessonType,
      } });
      lessonId = lesson.id;
      await api('delete', `${subgroups}/${subgroupId}`).expect(409);
      await api('put', `${subgroups}/${subgroupId}`).send({ ...subgroupData(), isActive: false }).expect(200);
      expect(await prisma.lesson.findUnique({ where: { id: lessonId } })).not.toBeNull();
    } finally {
      if (lessonId) await prisma.lesson.delete({ where: { id: lessonId } });
      await prisma.groupAcademicYear.delete({ where: { id: link.id } });
    }
  });

});
