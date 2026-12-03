import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';

import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface CalendarFilters {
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

describe('Calendar — интеграционное тестирование', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let testData: TestData;
  let draftWeekId: number;
  let emptyWeekId: number;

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

    const databases = await prisma.$queryRaw<
      { database_name: string }[]
    >`
      SELECT current_database() AS database_name
    `;

    expect(databases[0].database_name)
      .toBe('eds_schedule_test');
      
    // Получение данных опубликованного занятия

    const publishedLessons =
      await prisma.$queryRaw<TestData[]>`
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
          AND l.classroom_id IS NOT NULL
        ORDER BY
          l.lesson_date,
          l.start_time,
          l.id
        LIMIT 1
      `;

    expect(publishedLessons).toHaveLength(1);

    testData = publishedLessons[0];

    // Получение недели с черновиком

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
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // ==========================================
  // Вспомогательные функции
  // ==========================================

  async function getCalendar(
    filters: CalendarFilters,
  ): Promise<string> {
    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/calendar/export')
      .query(filters)
      .expect(200);

    return response.text;
  }

  async function getExpectedLessonIds(
    filters: CalendarFilters,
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

  function getCalendarLessonIds(
    calendar: string,
  ): number[] {
    const unfoldedCalendar = calendar.replace(
      /\r\n[ \t]/g,
      '',
    );

    const matches = unfoldedCalendar.matchAll(
      /^UID:lesson-(\d+)@eds-schedule\.local\r?$/gm,
    );

    return Array.from(
      matches,
      (match) => Number(match[1]),
    );
  }

  async function expectMatchingCalendar(
    filters: CalendarFilters,
  ): Promise<void> {
    const expectedIds =
      await getExpectedLessonIds(filters);

    expect(expectedIds.length)
      .toBeGreaterThan(0);

    const calendar =
      await getCalendar(filters);

    const actualIds =
      getCalendarLessonIds(calendar);

    expect(actualIds).toEqual(expectedIds);

    expect(
      calendar.match(/BEGIN:VEVENT/g),
    ).toHaveLength(expectedIds.length);

    expect(
      calendar.match(/END:VEVENT/g),
    ).toHaveLength(expectedIds.length);

    expect(
      new Set(actualIds).size,
    ).toBe(expectedIds.length);
  }

  // ==========================================
  // Проверка экспорта календаря
  // ==========================================

  it('INT-54: возвращает календарный файл с корректными HTTP-заголовками', async () => {
    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/calendar/export')
      .query({
        academicWeekId: testData.academicWeekId,
      })
      .expect(200)
      .expect(
        'Content-Type',
        /text\/calendar;\s*charset=utf-8/i,
      )
      .expect('Cache-Control', 'no-store');

    expect(
      response.headers['content-disposition'],
    ).toBe(
      `attachment; filename="eds-schedule-week-${testData.academicWeekId}.ics"`,
    );

    expect(
      Number(response.headers['content-length']),
    ).toBe(
      Buffer.byteLength(response.text, 'utf8'),
    );

    expect(
      response.text.startsWith(
        'BEGIN:VCALENDAR\r\n',
      ),
    ).toBe(true);

    expect(response.text).toContain(
      'VERSION:2.0',
    );

    expect(
      response.text.endsWith(
        'END:VCALENDAR\r\n',
      ),
    ).toBe(true);
  });

  it('INT-55: экспортирует все опубликованные занятия выбранной недели', async () => {
    await expectMatchingCalendar({
      academicWeekId: testData.academicWeekId,
    });
  });

  it('INT-56: экспортирует занятия выбранной учебной группы', async () => {
    await expectMatchingCalendar({
      academicWeekId: testData.academicWeekId,
      studyGroupId: testData.studyGroupId,
    });
  });

  it('INT-57: экспортирует занятия выбранного преподавателя', async () => {
    await expectMatchingCalendar({
      academicWeekId: testData.academicWeekId,
      teacherId: testData.teacherId,
    });
  });

  it('INT-58: экспортирует занятия выбранной аудитории', async () => {
    await expectMatchingCalendar({
      academicWeekId: testData.academicWeekId,
      classroomId: testData.classroomId,
    });
  });

  it('INT-59: одновременно применяет все четыре фильтра', async () => {
    await expectMatchingCalendar({
      academicWeekId: testData.academicWeekId,
      studyGroupId: testData.studyGroupId,
      teacherId: testData.teacherId,
      classroomId: testData.classroomId,
    });
  });

  // ==========================================
  // Проверка некорректных запросов
  // ==========================================

  it('INT-60: возвращает HTTP 400 при отсутствии учебной недели', async () => {
    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/calendar/export')
      .expect(400);

    expect(response.body).toEqual(
      expect.objectContaining({
        statusCode: 400,
        message:
          'Для экспорта необходимо выбрать учебную неделю',
      }),
    );
  });

  it('INT-61: возвращает HTTP 400 при некорректном идентификаторе', async () => {
    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/calendar/export')
      .query({
        academicWeekId: testData.academicWeekId,
        teacherId: 'abc',
      })
      .expect(400);

    expect(response.body).toEqual(
      expect.objectContaining({
        statusCode: 400,
        message: expect.stringContaining(
          'teacherId',
        ),
      }),
    );
  });

  it('INT-62: отклоняет повторяющиеся параметры фильтрации', async () => {
    await request(
      app.getHttpServer(),
    )
      .get(
        '/api/calendar/export' +
        `?academicWeekId=${testData.academicWeekId}` +
        '&teacherId=4&teacherId=5',
      )
      .expect(400);
  });

  // ==========================================
  // Проверка отсутствующих данных
  // ==========================================

  it('INT-63: не позволяет экспортировать черновик расписания', async () => {
    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/calendar/export')
      .query({
        academicWeekId: draftWeekId,
      })
      .expect(404);

    expect(response.body).toEqual(
      expect.objectContaining({
        statusCode: 404,
        message:
          'Занятия для экспорта не найдены',
      }),
    );

    expect(
      response.headers['content-disposition'],
    ).toBeUndefined();
  });

  it('INT-64: возвращает HTTP 404 для недели без расписания', async () => {
    await request(
      app.getHttpServer(),
    )
      .get('/api/calendar/export')
      .query({
        academicWeekId: emptyWeekId,
      })
      .expect(404);
  });

  it('INT-65: возвращает HTTP 404 при отсутствии подходящих занятий', async () => {
    const filters: CalendarFilters = {
      academicWeekId: testData.academicWeekId,
      studyGroupId: 2147483647,
    };

    const expectedIds =
      await getExpectedLessonIds(filters);

    expect(expectedIds).toEqual([]);

    const response = await request(
      app.getHttpServer(),
    )
      .get('/api/calendar/export')
      .query(filters)
      .expect(404);

    expect(response.body).toEqual(
      expect.objectContaining({
        statusCode: 404,
        message:
          'Занятия для экспорта не найдены',
      }),
    );
  });
});
