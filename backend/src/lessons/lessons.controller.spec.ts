import { Test, TestingModule } from '@nestjs/testing';

import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';
import { Lesson } from './entities/lesson.entity';
import { LessonFiltersDto } from './dto/lesson-filters.dto';

describe('LessonsController', () => {
  let controller: LessonsController;

  const mockLessons: Lesson[] = [
    new Lesson(
      4,
      '2026-11-23',
      '09:00',
      '10:30',
      'Церковнославянский язык',
      'Практическое занятие',
      'Иванов Александр Сергеевич',
      'ДЕМО-Б1 — Подгруппа 1',
      'ДЕМО-101',
    ),
  ];

  const mockLessonsService = {
    findAll: jest.fn(
      (_filters: LessonFiltersDto): Promise<Lesson[]> =>
        Promise.resolve([]),
    ),
  };

  beforeEach(async () => {
    mockLessonsService.findAll.mockReset();

    mockLessonsService.findAll
      .mockResolvedValue(mockLessons);

    const module: TestingModule =
      await Test.createTestingModule({
        controllers: [LessonsController],
        providers: [
          {
            provide: LessonsService,
            useValue: mockLessonsService,
          },
        ],
      }).compile();

    controller = module.get<LessonsController>(
      LessonsController,
    );
  });

  // ==========================================
  // Ранее реализованные тесты
  // ==========================================

  // BE-10
  it('BE-10: экземпляр LessonsController должен быть создан', () => {
    expect(controller).toBeDefined();
  });

  // BE-11
  it('BE-11: контроллер должен возвращать занятия, полученные от сервиса', async () => {
    const result = await controller.findAll();

    expect(result).toEqual(mockLessons);

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledTimes(1);

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledWith(
      new LessonFiltersDto(),
    );
  });

  // ==========================================
  // Новые тесты фильтрации
  // ==========================================

  // BE-73
  it('BE-73: контроллер должен передавать фильтр учебной недели в сервис', async () => {
    const filters = new LessonFiltersDto(6);

    const result = await controller.findAll(
      filters,
    );

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledTimes(1);

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledWith(filters);

    expect(result).toEqual(mockLessons);
  });

  // BE-74
  it('BE-74: контроллер должен передавать все четыре фильтра в сервис', async () => {
    const filters = new LessonFiltersDto(
      6,
      16,
      4,
      53,
    );

    const result = await controller.findAll(
      filters,
    );

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledTimes(1);

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledWith(filters);

    expect(result).toEqual(mockLessons);
  });

  // BE-75
  it('BE-75: контроллер должен возвращать пустой массив при отсутствии подходящих занятий', async () => {
    mockLessonsService.findAll
      .mockResolvedValue([]);

    const filters = new LessonFiltersDto(
      undefined,
      2147483647,
    );

    const result = await controller.findAll(
      filters,
    );

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledWith(filters);

    expect(result).toEqual([]);
  });
});
