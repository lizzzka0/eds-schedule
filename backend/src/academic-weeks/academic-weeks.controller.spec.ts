import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';
import { AcademicWeeksController } from './academic-weeks.controller';
import { AcademicWeeksService } from './academic-weeks.service';
import { AcademicWeek } from './entities/academic-week.entity';

describe('AcademicWeeksController', () => {
  let controller: AcademicWeeksController;

  const mockWeeks: AcademicWeek[] = [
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
  ];

  const mockAcademicWeeksService = {
    findAll: jest.fn<() => Promise<AcademicWeek[]>>(),
  };

  beforeEach(async () => {
    mockAcademicWeeksService.findAll.mockReset();

    mockAcademicWeeksService.findAll
      .mockResolvedValue(mockWeeks);

    const module: TestingModule =
      await Test.createTestingModule({
        controllers: [AcademicWeeksController],
        providers: [
          {
            provide: AcademicWeeksService,
            useValue: mockAcademicWeeksService,
          },
        ],
      }).compile();

    controller = module.get<AcademicWeeksController>(
      AcademicWeeksController,
    );
  });

  // BE-21
  it('контроллер должен быть создан', () => {
    expect(controller).toBeDefined();
  });

  // BE-22
  it('должен асинхронно возвращать учебные недели из сервиса', async () => {
    const weeks = await controller.findAll();

    expect(weeks).toEqual(mockWeeks);

    expect(
      mockAcademicWeeksService.findAll,
    ).toHaveBeenCalledTimes(1);
  });
});
