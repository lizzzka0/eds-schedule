import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';
import { AcademicWeeksService } from './academic-weeks.service';
import { AcademicWeek } from './entities/academic-week.entity';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicWeeksService', () => {
  let service: AcademicWeeksService;

  const mockPrismaService = {
    academicWeek: {
      findMany:
        jest.fn<(query: unknown) => Promise<unknown[]>>(),
    },
  };

  // Демонстрационная запись учебной недели
  const mockWeek = {
    id: 6,
    number: 13,
    startDate: new Date('2026-11-23T00:00:00.000Z'),
    endDate: new Date('2026-11-29T00:00:00.000Z'),
    semesterId: 6,

    semester: {
      id: 6,
      number: 1,
      academicYearId: 6,

      academicYear: {
        id: 6,
        name: '2026/2027',
      },
    },

    schedules: [
      {
        id: 1,
      },
    ],
  };

  beforeEach(async () => {
    mockPrismaService.academicWeek.findMany.mockReset();

    mockPrismaService.academicWeek.findMany
      .mockResolvedValue([mockWeek]);

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          AcademicWeeksService,
          {
            provide: PrismaService,
            useValue: mockPrismaService,
          },
        ],
      }).compile();

    service = module.get<AcademicWeeksService>(
      AcademicWeeksService,
    );
  });

  // BE-12
  it('сервис должен быть создан', () => {
    expect(service).toBeDefined();
  });

  // BE-13
  it('должен возвращать список учебных недель', async () => {
    const weeks = await service.findAll();

    expect(Array.isArray(weeks)).toBe(true);
    expect(weeks).toHaveLength(1);

    expect(
      mockPrismaService.academicWeek.findMany,
    ).toHaveBeenCalledTimes(1);
  });

  // BE-14
  it('должен запрашивать связанные учебные периоды и опубликованные расписания', async () => {
    await service.findAll();

    expect(
      mockPrismaService.academicWeek.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          semester: {
            include: {
              academicYear: true,
            },
          },

          schedules: {
            where: {
              status: 'PUBLISHED',
            },

            select: {
              id: true,
            },
          },
        },
      }),
    );
  });

  // BE-15
  it('должен запрашивать недели в хронологическом порядке', async () => {
    await service.findAll();

    expect(
      mockPrismaService.academicWeek.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { startDate: 'asc' },
          { id: 'asc' },
        ],
      }),
    );
  });

  // BE-16
  it('должен преобразовывать запись БД в объект AcademicWeek', async () => {
    const weeks = await service.findAll();

    expect(weeks[0]).toBeInstanceOf(AcademicWeek);

    expect(weeks[0]).toEqual(
      new AcademicWeek(
        6,
        13,
        '2026-11-23',
        '2026-11-29',
        6,
        1,
        6,
        '2026/2027',
        true,
      ),
    );
  });

  // BE-17
  it('должен определять наличие опубликованного расписания', async () => {
    const weeks = await service.findAll();

    expect(
      weeks[0].hasPublishedSchedule,
    ).toBe(true);
  });

  // BE-18
  it('должен определять отсутствие опубликованного расписания', async () => {
    mockPrismaService.academicWeek.findMany
      .mockResolvedValue([
        {
          ...mockWeek,
          schedules: [],
        },
      ]);

    const weeks = await service.findAll();

    expect(
      weeks[0].hasPublishedSchedule,
    ).toBe(false);
  });

  // BE-19
  it('должен возвращать пустой массив при отсутствии учебных недель', async () => {
    mockPrismaService.academicWeek.findMany
      .mockResolvedValue([]);

    const weeks = await service.findAll();

    expect(weeks).toEqual([]);
  });

  // BE-20
  it('должен передавать ошибку базы данных вызывающему коду', async () => {
    mockPrismaService.academicWeek.findMany
      .mockRejectedValue(
        new Error('Ошибка подключения к базе данных'),
      );

    await expect(
      service.findAll(),
    ).rejects.toThrow(
      'Ошибка подключения к базе данных',
    );
  });
});
