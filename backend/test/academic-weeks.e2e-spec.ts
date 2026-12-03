import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { AcademicWeek } from '../src/academic-weeks/entities/academic-week.entity';

describe('AcademicWeeks — интеграционное тестирование', () => {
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

    // Проверка подключения к нужной базе данных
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

  // Вспомогательный метод получения учебных недель
  async function getWeeks(): Promise<AcademicWeek[]> {
    const response = await request(app.getHttpServer())
      .get('/api/academic-weeks')
      .expect(200);

    return response.body as AcademicWeek[];
  }

  // INT-09
  it('INT-09: API учебных недель должен возвращать HTTP 200', async () => {
    await request(app.getHttpServer())
      .get('/api/academic-weeks')
      .expect(200);
  });

  // INT-10
  it('INT-10: API должен возвращать массив учебных недель', async () => {
    const weeks = await getWeeks();

    expect(Array.isArray(weeks)).toBe(true);
  });

  // INT-11
  it('INT-11: учебные недели должны соответствовать данным PostgreSQL', async () => {
    const weeks = await getWeeks();

    const databaseWeeks = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT id
      FROM schedule.academic_weeks
      ORDER BY id
    `;

    expect(databaseWeeks).toHaveLength(4);

    expect(weeks).toHaveLength(
      databaseWeeks.length,
    );

    const actualIds = weeks
      .map((week) => week.id)
      .sort((a, b) => a - b);

    const expectedIds = databaseWeeks
      .map((week) => week.id);

    expect(actualIds).toEqual(expectedIds);
  });

  // INT-12
  it('INT-12: учебные недели должны иметь корректную структуру JSON', async () => {
    const weeks = await getWeeks();

    expect(weeks.length).toBeGreaterThan(0);

    for (const week of weeks) {
      expect(week).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          number: expect.any(Number),
          startDate: expect.any(String),
          endDate: expect.any(String),
          semesterId: expect.any(Number),
          semesterNumber: expect.any(Number),
          academicYearId: expect.any(Number),
          academicYear: expect.any(String),
          hasPublishedSchedule: expect.any(Boolean),
        }),
      );

      expect(week.number).toBeGreaterThan(0);

      expect(week.semesterNumber)
        .toBeGreaterThan(0);

      expect(week.startDate).toMatch(
        /^\d{4}-\d{2}-\d{2}$/,
      );

      expect(week.endDate).toMatch(
        /^\d{4}-\d{2}-\d{2}$/,
      );

      expect(week.academicYear).toMatch(
        /^\d{4}\/\d{4}$/,
      );

      expect(week.startDate <= week.endDate)
        .toBe(true);
    }
  });

  // INT-13
  it('INT-13: учебные недели должны быть отсортированы хронологически', async () => {
    const weeks = await getWeeks();

    const sortedWeeks = [...weeks].sort((a, b) => {
      return (
        a.startDate.localeCompare(b.startDate) ||
        a.id - b.id
      );
    });

    expect(weeks).toEqual(sortedWeeks);
  });

  // INT-14
  it('INT-14: связанные учебные периоды должны соответствовать данным PostgreSQL', async () => {
    const weeks = await getWeeks();

    const databaseWeeks = await prisma.$queryRaw<
      {
        id: number;
        number: number;
        startDate: string;
        endDate: string;
        semesterId: number;
        semesterNumber: number;
        academicYearId: number;
        academicYear: string;
      }[]
    >`
      SELECT
        aw.id,
        aw.number,
        TO_CHAR(
          aw.start_date,
          'YYYY-MM-DD'
        ) AS "startDate",
        TO_CHAR(
          aw.end_date,
          'YYYY-MM-DD'
        ) AS "endDate",
        s.id AS "semesterId",
        s.number AS "semesterNumber",
        ay.id AS "academicYearId",
        ay.name AS "academicYear"
      FROM schedule.academic_weeks aw
      JOIN schedule.semesters s
        ON s.id = aw.semester_id
      JOIN schedule.academic_years ay
        ON ay.id = s.academic_year_id
      ORDER BY aw.start_date, aw.id
    `;

    expect(weeks).toHaveLength(
      databaseWeeks.length,
    );

    for (const databaseWeek of databaseWeeks) {
      const apiWeek = weeks.find(
        (week) => week.id === databaseWeek.id,
      );

      expect(apiWeek).toEqual(
        expect.objectContaining(databaseWeek),
      );
    }
  });

  // INT-15
  it('INT-15: признак опубликованного расписания должен соответствовать данным БД', async () => {
    const weeks = await getWeeks();

    const databaseWeeks = await prisma.$queryRaw<
      {
        id: number;
        hasPublishedSchedule: boolean;
      }[]
    >`
      SELECT
        aw.id,
        EXISTS (
          SELECT 1
          FROM schedule.schedules s
          WHERE s.academic_week_id = aw.id
            AND s.status = 'PUBLISHED'
        ) AS "hasPublishedSchedule"
      FROM schedule.academic_weeks aw
    `;

    expect(
      databaseWeeks.filter(
        (week) => week.hasPublishedSchedule,
      ),
    ).toHaveLength(1);

    expect(weeks).toHaveLength(
      databaseWeeks.length,
    );

    for (const databaseWeek of databaseWeeks) {
      const apiWeek = weeks.find(
        (week) => week.id === databaseWeek.id,
      );

      expect(apiWeek).toEqual(
        expect.objectContaining(databaseWeek),
      );
    }
  });

  // INT-16
  it('INT-16: недели с черновиками и без расписания должны иметь признак false', async () => {
    const weeks = await getWeeks();

    const draftWeeks = await prisma.$queryRaw<
      { id: number }[]
    >`
      SELECT DISTINCT aw.id
      FROM schedule.academic_weeks aw
      JOIN schedule.schedules s
        ON s.academic_week_id = aw.id
      WHERE s.status = 'DRAFT'
        AND NOT EXISTS (
          SELECT 1
          FROM schedule.schedules published
          WHERE published.academic_week_id = aw.id
            AND published.status = 'PUBLISHED'
        )
    `;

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
    `;

    expect(draftWeeks).toHaveLength(1);

    expect(emptyWeeks).toHaveLength(2);

    for (const databaseWeek of [
      ...draftWeeks,
      ...emptyWeeks,
    ]) {
      const apiWeek = weeks.find(
        (week) => week.id === databaseWeek.id,
      );

      expect(apiWeek).toBeDefined();

      expect(apiWeek?.hasPublishedSchedule)
        .toBe(false);
    }
  });
});
