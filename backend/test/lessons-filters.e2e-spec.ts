import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Lesson } from '../src/lessons/entities/lesson.entity';

interface LessonFilters {
  academicWeekId?: number;
  studyGroupId?: number;
  teacherId?: number;
  classroomId?: number;
}

interface TestData {
  academicWeekId: number;
  studyGroupId: number;
  teacherId: number;
  classroomId: number;
}

describe('Lessons — интеграционное тестирование фильтрации', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let testData: TestData;
  let draftWeekId: number;
  let emptyWeekId: number;
  let incompatibleClassroomId: number;

  // ==========================================
  // Подготовка тестового окружения
  // ==========================================

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app = moduleFixture.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    // Проверка используемой базы данных

    const databases = await prisma.$queryRaw<
      { database_name: string }[]
    >`
      SELECT current_database() AS database_name
    `;

    expect(databases[0].database_name)
      .toBe('eds_schedule_test');

    // Получение идентификаторов опубликованного занятия

    const publishedLessons = await prisma.$queryRaw<
      TestData[]
    >`
      SELECT
        s.academic_week_id AS "academicWeekId",
        gay.study_group_id AS "studyGroupId",
        l.teacher_id AS "teacherId",
        l.classroom_id AS "classroomId"
      FROM schedule.lessons l
      JOIN schedule.schedules s
        ON s.id = l.schedule_id
      JOIN schedule.group_academic_years gay
        ON gay.id = l.group_academic_year_id
      JOIN schedule.study_groups sg
        ON sg.id = gay.study_group_id
      WHERE s.status = 'PUBLISHED'
        AND sg.name = 'ДЕМО-Б1'
        AND l.subgroup_id IS NOT NULL
        AND l.classroom_id IS NOT NULL
      ORDER BY
        l.lesson_date,
        l.start_time,
        l.id
      LIMIT 1
    `;

    expect(publishedLessons).toHaveLength(1);

    testData = publishedLessons[0];

    // Получение недели с черновиком расписания

    const draftWeeks = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT aw.id
      FROM schedule.academic_weeks aw
      WHERE EXISTS (
        SELECT 1
        FROM schedule.schedules s
        JOIN schedule.lessons l
          ON l.schedule_id = s.id
        WHERE s.academic_week_id = aw.id
          AND s.status = 'DRAFT'
      )
      AND NOT EXISTS (
        SELECT 1
        FROM schedule.schedules s
        WHERE s.academic_week_id = aw.id
          AND s.status = 'PUBLISHED'
      )
      ORDER BY aw.start_date, aw.id
      LIMIT 1
    `;

    expect(draftWeeks).toHaveLength(1);

    draftWeekId = draftWeeks[0].id;

    // Получение недели без расписания

    const emptyWeeks = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT aw.id
      FROM schedule.academic_weeks aw
      WHERE NOT EXISTS (
        SELECT 1
        FROM schedule.schedules s
        WHERE s.academic_week_id = aw.id
      )
      ORDER BY aw.start_date, aw.id
      LIMIT 1
    `;

    expect(emptyWeeks).toHaveLength(1);

    emptyWeekId = emptyWeeks[0].id;

    // Получение аудитории, в которой выбранная
    // учебная группа не имеет опубликованных занятий

    const incompatibleClassrooms =
      await prisma.$queryRaw<{ id: number }[]>`
        SELECT c.id
        FROM schedule.classrooms c
        WHERE c.is_active = true
          AND EXISTS (
            SELECT 1
            FROM schedule.lessons l
            JOIN schedule.schedules s
              ON s.id = l.schedule_id
            WHERE l.classroom_id = c.id
              AND s.status = 'PUBLISHED'
          )
          AND NOT EXISTS (
            SELECT 1
            FROM schedule.lessons l
            JOIN schedule.schedules s
              ON s.id = l.schedule_id
            JOIN schedule.group_academic_years gay
              ON gay.id = l.group_academic_year_id
            WHERE l.classroom_id = c.id
              AND gay.study_group_id =
                ${testData.studyGroupId}
              AND s.status = 'PUBLISHED'
          )
        ORDER BY c.id
        LIMIT 1
      `;

    expect(incompatibleClassrooms)
      .toHaveLength(1);

    incompatibleClassroomId =
      incompatibleClassrooms[0].id;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // ==========================================
  // Вспомогательные методы
  // ==========================================

  async function getLessons(
    filters: LessonFilters = {},
  ): Promise<Lesson[]> {
    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/lessons')
      .query(filters)
      .expect(200);

    expect(Array.isArray(response.body))
      .toBe(true);

    return response.body as Lesson[];
  }

  async function getExpectedLessonIds(
    filters: LessonFilters = {},
  ): Promise<number[]> {
    const academicWeekId =
      filters.academicWeekId ?? null;

    const studyGroupId =
      filters.studyGroupId ?? null;

    const teacherId =
      filters.teacherId ?? null;

    const classroomId =
      filters.classroomId ?? null;

    const lessons = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT l.id
      FROM schedule.lessons l
      JOIN schedule.schedules s
        ON s.id = l.schedule_id
      JOIN schedule.group_academic_years gay
        ON gay.id = l.group_academic_year_id
      WHERE s.status = 'PUBLISHED'

        AND (
          ${academicWeekId}::integer IS NULL
          OR s.academic_week_id =
            ${academicWeekId}::integer
        )

        AND (
          ${studyGroupId}::integer IS NULL
          OR gay.study_group_id =
            ${studyGroupId}::integer
        )

        AND (
          ${teacherId}::integer IS NULL
          OR l.teacher_id =
            ${teacherId}::integer
        )

        AND (
          ${classroomId}::integer IS NULL
          OR l.classroom_id =
            ${classroomId}::integer
        )

      ORDER BY
        l.lesson_date,
        l.start_time,
        l.id
    `;

    return lessons.map((lesson) => lesson.id);
  }

  async function expectMatchingLessons(
    filters: LessonFilters = {},
  ): Promise<void> {
    const actualLessons =
      await getLessons(filters);

    const expectedIds =
      await getExpectedLessonIds(filters);

    expect(expectedIds.length)
      .toBeGreaterThan(0);

    expect(
      actualLessons.map((lesson) => lesson.id),
    ).toEqual(expectedIds);
  }

  async function expectBadRequest(
    query: string,
    parameterName: string,
  ): Promise<void> {
    const response = await request(
      app.getHttpServer(),
    )
      .get(`/api/lessons?${query}`)
      .expect(400);

    expect(response.body).toEqual(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        message: expect.stringContaining(
          parameterName,
        ),
      }),
    );
  }

  // ==========================================
  // Проверка фильтрации занятий
  // ==========================================

  // INT-32
  it('INT-32: без фильтров должны возвращаться все опубликованные занятия', async () => {
    await expectMatchingLessons();
  });

  // INT-33
  it('INT-33: фильтрация по учебной неделе должна соответствовать данным PostgreSQL', async () => {
    await expectMatchingLessons({
      academicWeekId: testData.academicWeekId,
    });
  });

  // INT-34
  it('INT-34: фильтрация по учебной группе должна соответствовать данным PostgreSQL', async () => {
    await expectMatchingLessons({
      studyGroupId: testData.studyGroupId,
    });
  });

  // INT-35
  it('INT-35: фильтрация по группе должна включать занятия обеих подгрупп', async () => {
    const lessons = await getLessons({
      academicWeekId: testData.academicWeekId,
      studyGroupId: testData.studyGroupId,
    });

    const subgroupLessons =
      await prisma.$queryRaw<
        {
          id: number;
          subgroupId: number;
        }[]
      >`
        SELECT
          l.id,
          l.subgroup_id AS "subgroupId"
        FROM schedule.lessons l
        JOIN schedule.schedules s
          ON s.id = l.schedule_id
        JOIN schedule.group_academic_years gay
          ON gay.id = l.group_academic_year_id
        WHERE s.status = 'PUBLISHED'
          AND s.academic_week_id =
            ${testData.academicWeekId}
          AND gay.study_group_id =
            ${testData.studyGroupId}
          AND l.subgroup_id IS NOT NULL
      `;

    const subgroupIds = new Set(
      subgroupLessons.map(
        (lesson) => lesson.subgroupId,
      ),
    );

    expect(subgroupIds.size)
      .toBeGreaterThanOrEqual(2);

    const actualIds = lessons.map(
      (lesson) => lesson.id,
    );

    for (const lesson of subgroupLessons) {
      expect(actualIds).toContain(lesson.id);
    }
  });

  // INT-36
  it('INT-36: фильтрация по преподавателю должна соответствовать данным PostgreSQL', async () => {
    await expectMatchingLessons({
      teacherId: testData.teacherId,
    });
  });

  // INT-37
  it('INT-37: фильтрация по аудитории должна соответствовать данным PostgreSQL', async () => {
    await expectMatchingLessons({
      classroomId: testData.classroomId,
    });
  });

  // INT-38
  it('INT-38: фильтры учебной недели и группы должны применяться одновременно', async () => {
    await expectMatchingLessons({
      academicWeekId: testData.academicWeekId,
      studyGroupId: testData.studyGroupId,
    });
  });

  // INT-39
  it('INT-39: все четыре фильтра должны применяться одновременно', async () => {
    await expectMatchingLessons({
      academicWeekId: testData.academicWeekId,
      studyGroupId: testData.studyGroupId,
      teacherId: testData.teacherId,
      classroomId: testData.classroomId,
    });
  });

  // INT-40
  it('INT-40: при фильтрации должна сохраняться хронологическая сортировка', async () => {
    const lessons = await getLessons({
      academicWeekId: testData.academicWeekId,
    });

    expect(lessons.length)
      .toBeGreaterThan(1);

    const sortedLessons = [...lessons].sort(
      (first, second) =>
        first.date.localeCompare(second.date) ||
        first.startTime.localeCompare(
          second.startTime,
        ) ||
        first.id - second.id,
    );

    expect(lessons).toEqual(sortedLessons);
  });

  // ==========================================
  // Отсутствие подходящих занятий
  // ==========================================

  // INT-41
  it('INT-41: несовместимые фильтры должны возвращать пустой массив', async () => {
    const filters = {
      studyGroupId: testData.studyGroupId,
      classroomId: incompatibleClassroomId,
    };

    const expectedIds =
      await getExpectedLessonIds(filters);

    expect(expectedIds).toEqual([]);

    const lessons = await getLessons(filters);

    expect(lessons).toEqual([]);
  });

  // INT-42
  it('INT-42: несуществующая учебная группа должна возвращать пустой массив', async () => {
    const nonexistentId = 2147483647;

    const groups = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.study_groups
      WHERE id = ${nonexistentId}::integer
    `;

    expect(groups).toEqual([]);

    const lessons = await getLessons({
      studyGroupId: nonexistentId,
    });

    expect(lessons).toEqual([]);
  });

  // INT-43
  it('INT-43: неделя с черновиком расписания должна возвращать пустой массив', async () => {
    const lessons = await getLessons({
      academicWeekId: draftWeekId,
    });

    expect(lessons).toEqual([]);
  });

  // INT-44
  it('INT-44: неделя без расписания должна возвращать пустой массив', async () => {
    const lessons = await getLessons({
      academicWeekId: emptyWeekId,
    });

    expect(lessons).toEqual([]);
  });

  // ==========================================
  // Валидация HTTP-запросов
  // ==========================================

  // INT-45
  it('INT-45: нулевой идентификатор должен возвращать HTTP 400', async () => {
    await expectBadRequest(
      'academicWeekId=0',
      'academicWeekId',
    );
  });

  // INT-46
  it('INT-46: отрицательный идентификатор должен возвращать HTTP 400', async () => {
    await expectBadRequest(
      'studyGroupId=-1',
      'studyGroupId',
    );
  });

  // INT-47
  it('INT-47: дробный идентификатор должен возвращать HTTP 400', async () => {
    await expectBadRequest(
      'teacherId=1.5',
      'teacherId',
    );
  });

  // INT-48
  it('INT-48: текстовый идентификатор должен возвращать HTTP 400', async () => {
    await expectBadRequest(
      'classroomId=abc',
      'classroomId',
    );
  });

  // INT-49
  it('INT-49: пустой параметр должен возвращать HTTP 400', async () => {
    await expectBadRequest(
      'teacherId=',
      'teacherId',
    );
  });

  // INT-50
  it('INT-50: повторяющиеся параметры должны возвращать HTTP 400', async () => {
    await expectBadRequest(
      'teacherId=4&teacherId=5',
      'teacherId',
    );
  });

  // INT-51
  it('INT-51: превышение диапазона INTEGER должно возвращать HTTP 400', async () => {
    await expectBadRequest(
      'teacherId=2147483648',
      'teacherId',
    );
  });

  // INT-52
  it('INT-52: максимально допустимый идентификатор должен приниматься', async () => {
    const filters = {
      teacherId: 2147483647,
    };

    const lessons = await getLessons(filters);

    const expectedIds =
      await getExpectedLessonIds(filters);

    expect(
      lessons.map((lesson) => lesson.id),
    ).toEqual(expectedIds);
  });

  // INT-53
  it('INT-53: неизвестный параметр должен игнорироваться', async () => {
    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/lessons')
      .query({
        academicWeekId: testData.academicWeekId,
        unknownParameter: 'test',
      })
      .expect(200);

    const expectedLessons = await getLessons({
      academicWeekId: testData.academicWeekId,
    });

    expect(response.body)
      .toEqual(expectedLessons);
  });
});
