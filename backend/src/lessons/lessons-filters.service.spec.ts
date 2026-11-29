import { Test, TestingModule } from '@nestjs/testing';

import { LessonsService } from './lessons.service';
import { PrismaService } from '../prisma/prisma.service';
import { LessonFiltersDto } from './dto/lesson-filters.dto';

describe('LessonsService — фильтрация расписания', () => {
  let service: LessonsService;

  const mockPrismaService = {
  lesson: {
    findMany: jest.fn(
      (_query: unknown): Promise<unknown[]> =>
        Promise.resolve([]),
    ),
  },
};

  beforeEach(async () => {
    mockPrismaService.lesson.findMany.mockReset();

    mockPrismaService.lesson.findMany
      .mockResolvedValue([]);

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          LessonsService,
          {
            provide: PrismaService,
            useValue: mockPrismaService,
          },
        ],
      }).compile();

    service = module.get<LessonsService>(
      LessonsService,
    );
  });

  // ==========================================
  // Проверка отдельных фильтров
  // ==========================================

  // BE-64
  it('BE-64: пустой DTO должен сохранять получение всех опубликованных занятий', async () => {
    await service.findAll(new LessonFiltersDto());

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schedule: {
            status: 'PUBLISHED',
          },
        },
      }),
    );
  });

  // BE-65
  it('BE-65: фильтрация по учебной неделе должна формировать корректный запрос', async () => {
    await service.findAll(
      new LessonFiltersDto(6),
    );

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schedule: {
            status: 'PUBLISHED',
            academicWeekId: 6,
          },
        },
      }),
    );
  });

  // BE-66
  it('BE-66: фильтрация по учебной группе должна выполняться через groupAcademicYear', async () => {
    await service.findAll(
      new LessonFiltersDto(undefined, 16),
    );

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schedule: {
            status: 'PUBLISHED',
          },
          groupAcademicYear: {
            studyGroupId: 16,
          },
        },
      }),
    );
  });

  // BE-67
  it('BE-67: фильтрация по преподавателю должна формировать корректный запрос', async () => {
    await service.findAll(
      new LessonFiltersDto(
        undefined,
        undefined,
        4,
      ),
    );

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schedule: {
            status: 'PUBLISHED',
          },
          teacherId: 4,
        },
      }),
    );
  });

  // BE-68
  it('BE-68: фильтрация по аудитории должна формировать корректный запрос', async () => {
    await service.findAll(
      new LessonFiltersDto(
        undefined,
        undefined,
        undefined,
        53,
      ),
    );

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schedule: {
            status: 'PUBLISHED',
          },
          classroomId: 53,
        },
      }),
    );
  });

  // ==========================================
  // Комбинированная фильтрация
  // ==========================================

  // BE-69
  it('BE-69: фильтры по учебной неделе и группе должны применяться одновременно', async () => {
    await service.findAll(
      new LessonFiltersDto(6, 16),
    );

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schedule: {
            status: 'PUBLISHED',
            academicWeekId: 6,
          },
          groupAcademicYear: {
            studyGroupId: 16,
          },
        },
      }),
    );
  });

  // BE-70
  it('BE-70: все четыре фильтра должны применяться одновременно', async () => {
    await service.findAll(
      new LessonFiltersDto(6, 16, 4, 53),
    );

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledTimes(1);

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schedule: {
            status: 'PUBLISHED',
            academicWeekId: 6,
          },
          groupAcademicYear: {
            studyGroupId: 16,
          },
          teacherId: 4,
          classroomId: 53,
        },
      }),
    );
  });

  // ==========================================
  // Обработка результата и сортировка
  // ==========================================

  // BE-71
  it('BE-71: при отсутствии подходящих занятий должен возвращаться пустой массив', async () => {
    mockPrismaService.lesson.findMany
      .mockResolvedValue([]);

    const result = await service.findAll(
      new LessonFiltersDto(6, 16, 4, 53),
    );

    expect(result).toEqual([]);

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledTimes(1);
  });

  // BE-72
  it('BE-72: при фильтрации должна сохраняться хронологическая сортировка занятий', async () => {
    await service.findAll(
      new LessonFiltersDto(6, 16, 4, 53),
    );

    expect(
      mockPrismaService.lesson.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { lessonDate: 'asc' },
          { startTime: 'asc' },
          { id: 'asc' },
        ],
      }),
    );
  });
});
