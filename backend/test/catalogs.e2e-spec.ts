import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

import { StudyGroup } from '../src/catalogs/entities/study-group.entity';
import { Teacher } from '../src/catalogs/entities/teacher.entity';
import { Classroom } from '../src/catalogs/entities/classroom.entity';

describe('Catalogs — интеграционное тестирование', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Подготовка приложения
  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app = moduleFixture.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    const databases = await prisma.$queryRaw<
      { database_name: string }[]
    >`
      SELECT current_database() AS database_name
    `;

    expect(databases[0].database_name)
      .toBe('eds_schedule_test');
  });

  // Завершение работы приложения
  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // Вспомогательные методы

  async function getStudyGroups(): Promise<StudyGroup[]> {
    const response = await request(app.getHttpServer())
      .get('/api/study-groups')
      .expect(200);

    return response.body as StudyGroup[];
  }

  async function getTeachers(): Promise<Teacher[]> {
    const response = await request(app.getHttpServer())
      .get('/api/teachers')
      .expect(200);

    return response.body as Teacher[];
  }

  async function getClassrooms(): Promise<Classroom[]> {
    const response = await request(app.getHttpServer())
      .get('/api/classrooms')
      .expect(200);

    return response.body as Classroom[];
  }

  // ==========================================
  // Учебные группы
  // ==========================================

  // INT-17
  it('INT-17: API учебных групп должен возвращать HTTP 200 и массив', async () => {
    const groups = await getStudyGroups();

    expect(Array.isArray(groups)).toBe(true);
  });

  // INT-18
  it('INT-18: активные учебные группы должны соответствовать данным PostgreSQL', async () => {
    const groups = await getStudyGroups();

    const databaseGroups = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.study_groups
      WHERE is_active = true
      ORDER BY id
    `;

    expect(databaseGroups).toHaveLength(4);

    expect(groups).toHaveLength(
      databaseGroups.length,
    );

    expect(
      groups.map((group) => group.id)
        .sort((a, b) => a - b),
    ).toEqual(
      databaseGroups.map((group) => group.id),
    );
  });

  // INT-19
  it('INT-19: учебные группы должны иметь корректную структуру JSON', async () => {
    const groups = await getStudyGroups();

    expect(groups.length).toBeGreaterThan(0);

    for (const group of groups) {
      expect(group).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          name: expect.any(String),
          programId: expect.any(Number),
          programName: expect.any(String),
          studyForm: expect.any(String),
        }),
      );

      expect(group.name.trim().length)
        .toBeGreaterThan(0);

      expect([
        'FULL_TIME',
        'PART_TIME',
      ]).toContain(group.studyForm);
    }
  });

  // INT-20
  it('INT-20: образовательные программы групп должны соответствовать данным БД', async () => {
    const groups = await getStudyGroups();

    const databaseGroups = await prisma.$queryRaw<
      {
        id: number;
        name: string;
        programId: number;
        programName: string;
        studyForm: string;
      }[]
    >`
      SELECT
        sg.id,
        sg.name,
        sg.program_id AS "programId",
        ep.name AS "programName",
        sg.study_form::text AS "studyForm"
      FROM schedule.study_groups sg
      JOIN schedule.educational_programs ep
        ON ep.id = sg.program_id
      WHERE sg.is_active = true
    `;

    expect(groups).toHaveLength(
      databaseGroups.length,
    );

    for (const databaseGroup of databaseGroups) {
      const apiGroup = groups.find(
        (group) => group.id === databaseGroup.id,
      );

      expect(apiGroup).toEqual(databaseGroup);
    }
  });

  // INT-21
  it('INT-21: учебные группы должны быть отсортированы по названию', async () => {
    const groups = await getStudyGroups();

    const sortedGroups = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.study_groups
      WHERE is_active = true
      ORDER BY name ASC, id ASC
    `;

    expect(
      groups.map((group) => group.id),
    ).toEqual(
      sortedGroups.map((group) => group.id),
    );
  });

  // ==========================================
  // Преподаватели
  // ==========================================

  // INT-22
  it('INT-22: API преподавателей должен возвращать HTTP 200 и массив', async () => {
    const teachers = await getTeachers();

    expect(Array.isArray(teachers)).toBe(true);
  });

  // INT-23
  it('INT-23: активные преподаватели должны соответствовать данным PostgreSQL', async () => {
    const teachers = await getTeachers();

    const databaseTeachers = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.teachers
      WHERE is_active = true
      ORDER BY id
    `;

    expect(databaseTeachers).toHaveLength(6);

    expect(teachers).toHaveLength(
      databaseTeachers.length,
    );

    expect(
      teachers.map((teacher) => teacher.id)
        .sort((a, b) => a - b),
    ).toEqual(
      databaseTeachers.map((teacher) => teacher.id),
    );
  });

  // INT-24
  it('INT-24: преподаватели должны иметь корректную структуру JSON', async () => {
    const teachers = await getTeachers();

    expect(teachers.length).toBeGreaterThan(0);

    for (const teacher of teachers) {
      expect(teacher).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          lastName: expect.any(String),
          firstName: expect.any(String),
          fullName: expect.any(String),
        }),
      );

      expect(
        teacher.middleName === null ||
        typeof teacher.middleName === 'string',
      ).toBe(true);

      expect(
        teacher.title === null ||
        typeof teacher.title === 'string',
      ).toBe(true);
    }
  });

  // INT-25
  it('INT-25: ФИО преподавателей должны соответствовать данным PostgreSQL', async () => {
    const teachers = await getTeachers();

    const databaseTeachers = await prisma.$queryRaw<
      {
        id: number;
        lastName: string;
        firstName: string;
        middleName: string | null;
        fullName: string;
        title: string | null;
      }[]
    >`
      SELECT
        id,
        last_name AS "lastName",
        first_name AS "firstName",
        middle_name AS "middleName",
        CONCAT_WS(
          ' ',
          last_name,
          first_name,
          NULLIF(middle_name, '')
        ) AS "fullName",
        title
      FROM schedule.teachers
      WHERE is_active = true
    `;

    expect(teachers).toHaveLength(
      databaseTeachers.length,
    );

    for (const databaseTeacher of databaseTeachers) {
      const apiTeacher = teachers.find(
        (teacher) => teacher.id === databaseTeacher.id,
      );

      expect(apiTeacher).toEqual(databaseTeacher);
    }
  });

  // INT-26
  it('INT-26: преподаватели должны быть отсортированы по ФИО', async () => {
    const teachers = await getTeachers();

    const sortedTeachers = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.teachers
      WHERE is_active = true
      ORDER BY
        last_name ASC,
        first_name ASC,
        middle_name ASC NULLS LAST,
        id ASC
    `;

    expect(
      teachers.map((teacher) => teacher.id),
    ).toEqual(
      sortedTeachers.map((teacher) => teacher.id),
    );
  });

  // ==========================================
  // Аудитории
  // ==========================================

  // INT-27
  it('INT-27: API аудиторий должен возвращать HTTP 200 и массив', async () => {
    const classrooms = await getClassrooms();

    expect(Array.isArray(classrooms)).toBe(true);
  });

  // INT-28
  it('INT-28: активные аудитории должны соответствовать данным PostgreSQL', async () => {
    const classrooms = await getClassrooms();

    const databaseClassrooms = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.classrooms
      WHERE is_active = true
      ORDER BY id
    `;

    expect(databaseClassrooms.length).toBeGreaterThan(0);

    expect(classrooms).toHaveLength(
      databaseClassrooms.length,
    );

    expect(
      classrooms.map((classroom) => classroom.id)
        .sort((a, b) => a - b),
    ).toEqual(
      databaseClassrooms.map((classroom) => classroom.id),
    );
  });

  // INT-29
  it('INT-29: аудитории должны иметь корректную структуру JSON', async () => {
    const classrooms = await getClassrooms();

    expect(classrooms.length).toBeGreaterThan(0);

    for (const classroom of classrooms) {
      expect(classroom).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          number: expect.any(String),
        }),
      );

      expect(
        classroom.name === null ||
        typeof classroom.name === 'string',
      ).toBe(true);

      expect(
        classroom.capacity === null ||
        typeof classroom.capacity === 'number',
      ).toBe(true);

      if (classroom.capacity !== null) {
        expect(classroom.capacity)
          .toBeGreaterThan(0);

        expect(
          Number.isInteger(classroom.capacity),
        ).toBe(true);
      }
    }
  });

  // INT-30
  it('INT-30: атрибуты аудиторий должны соответствовать данным PostgreSQL', async () => {
    const classrooms = await getClassrooms();

    const databaseClassrooms = await prisma.$queryRaw<
      {
        id: number;
        number: string;
        name: string | null;
        capacity: number | null;
      }[]
    >`
      SELECT
        id,
        number,
        name,
        capacity
      FROM schedule.classrooms
      WHERE is_active = true
    `;

    expect(classrooms).toHaveLength(
      databaseClassrooms.length,
    );

    for (const databaseClassroom of databaseClassrooms) {
      const apiClassroom = classrooms.find(
        (classroom) =>
          classroom.id === databaseClassroom.id,
      );

      expect(apiClassroom).toEqual(databaseClassroom);
    }
  });

  // INT-31
  it('INT-31: аудитории должны быть отсортированы по номеру', async () => {
    const classrooms = await getClassrooms();

    const sortedClassrooms = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.classrooms
      WHERE is_active = true
      ORDER BY number ASC, id ASC
    `;

    expect(
      classrooms.map((classroom) => classroom.id),
    ).toEqual(
      sortedClassrooms.map((classroom) => classroom.id),
    );
  });
});
