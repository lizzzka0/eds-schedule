import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';

import { CatalogsController } from './catalogs.controller';
import { CatalogsService } from './catalogs.service';

import { StudyGroup } from './entities/study-group.entity';
import { Teacher } from './entities/teacher.entity';
import { Classroom } from './entities/classroom.entity';

describe('CatalogsController', () => {
  let controller: CatalogsController;

  // Демонстрационные учебные группы
  const mockGroups: StudyGroup[] = [
    new StudyGroup(
      1,
      'ДЕМО-Б1',
      1,
      'Демонстрационная программа',
      'FULL_TIME',
    ),
  ];

  // Демонстрационные преподаватели
  const mockTeachers: Teacher[] = [
    new Teacher(
      1,
      'Иванов',
      'Александр',
      'Сергеевич',
      'Иванов Александр Сергеевич',
      null,
    ),
  ];

  // Демонстрационные аудитории
  const mockClassrooms: Classroom[] = [
    new Classroom(
      1,
      'ДЕМО-101',
      'Учебная аудитория',
      30,
    ),
  ];

  // Подмена настоящего сервиса
  const mockCatalogsService = {
    findStudyGroups:
      jest.fn<() => Promise<StudyGroup[]>>(),

    findTeachers:
      jest.fn<() => Promise<Teacher[]>>(),

    findClassrooms:
      jest.fn<() => Promise<Classroom[]>>(),
  };

  beforeEach(async () => {
    mockCatalogsService.findStudyGroups.mockReset();
    mockCatalogsService.findTeachers.mockReset();
    mockCatalogsService.findClassrooms.mockReset();

    mockCatalogsService.findStudyGroups
      .mockResolvedValue(mockGroups);

    mockCatalogsService.findTeachers
      .mockResolvedValue(mockTeachers);

    mockCatalogsService.findClassrooms
      .mockResolvedValue(mockClassrooms);

    const module: TestingModule =
      await Test.createTestingModule({
        controllers: [CatalogsController],

        providers: [
          {
            provide: CatalogsService,
            useValue: mockCatalogsService,
          },
        ],
      }).compile();

    controller = module.get<CatalogsController>(
      CatalogsController,
    );
  });

  // BE-40
  it('контроллер должен быть создан', () => {
    expect(controller).toBeDefined();
  });

  // BE-41
  it('должен асинхронно возвращать учебные группы из сервиса', async () => {
    const groups = await controller.findStudyGroups();

    expect(groups).toEqual(mockGroups);

    expect(
      mockCatalogsService.findStudyGroups,
    ).toHaveBeenCalledTimes(1);
  });

  // BE-42
  it('должен асинхронно возвращать преподавателей из сервиса', async () => {
    const teachers = await controller.findTeachers();

    expect(teachers).toEqual(mockTeachers);

    expect(
      mockCatalogsService.findTeachers,
    ).toHaveBeenCalledTimes(1);
  });

  // BE-43
  it('должен асинхронно возвращать аудитории из сервиса', async () => {
    const classrooms = await controller.findClassrooms();

    expect(classrooms).toEqual(mockClassrooms);

    expect(
      mockCatalogsService.findClassrooms,
    ).toHaveBeenCalledTimes(1);
  });
});
