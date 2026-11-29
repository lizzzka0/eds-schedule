import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';

import { CatalogsService } from './catalogs.service';
import { PrismaService } from '../prisma/prisma.service';

import { StudyGroup } from './entities/study-group.entity';
import { Teacher } from './entities/teacher.entity';
import { Classroom } from './entities/classroom.entity';

describe('CatalogsService', () => {
  let service: CatalogsService;

  const mockPrismaService = {
    studyGroup: {
      findMany:
        jest.fn<(query: unknown) => Promise<unknown[]>>(),
    },

    teacher: {
      findMany:
        jest.fn<(query: unknown) => Promise<unknown[]>>(),
    },

    classroom: {
      findMany:
        jest.fn<(query: unknown) => Promise<unknown[]>>(),
    },
  };

  // Демонстрационная учебная группа
  const mockGroup = {
    id: 1,
    name: 'ДЕМО-Б1',
    programId: 1,
    studyForm: 'FULL_TIME',
    isActive: true,

    program: {
      id: 1,
      name: 'Демонстрационная программа',
    },
  };

  // Демонстрационный преподаватель
  const mockTeacher = {
    id: 1,
    lastName: 'Иванов',
    firstName: 'Александр',
    middleName: 'Сергеевич',
    title: null,
    isActive: true,
  };

  // Демонстрационная аудитория
  const mockClassroom = {
    id: 1,
    number: 'ДЕМО-101',
    name: 'Учебная аудитория',
    capacity: 30,
    isActive: true,
  };

  beforeEach(async () => {
    mockPrismaService.studyGroup.findMany.mockReset();

    mockPrismaService.teacher.findMany.mockReset();

    mockPrismaService.classroom.findMany.mockReset();

    mockPrismaService.studyGroup.findMany
      .mockResolvedValue([mockGroup]);

    mockPrismaService.teacher.findMany
      .mockResolvedValue([mockTeacher]);

    mockPrismaService.classroom.findMany
      .mockResolvedValue([mockClassroom]);

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          CatalogsService,
          {
            provide: PrismaService,
            useValue: mockPrismaService,
          },
        ],
      }).compile();

    service = module.get<CatalogsService>(
      CatalogsService,
    );
  });

  // BE-23
  it('сервис должен быть создан', () => {
    expect(service).toBeDefined();
  });

  // ==========================================
  // Учебные группы
  // ==========================================

  // BE-24
  it('должен возвращать список учебных групп', async () => {
    const groups = await service.findStudyGroups();

    expect(Array.isArray(groups)).toBe(true);
    expect(groups).toHaveLength(1);

    expect(
      mockPrismaService.studyGroup.findMany,
    ).toHaveBeenCalledTimes(1);
  });

  // BE-25
  it('должен запрашивать только активные учебные группы', async () => {
    await service.findStudyGroups();

    expect(
      mockPrismaService.studyGroup.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
        },

        include: {
          program: true,
        },
      }),
    );
  });

  // BE-26
  it('должен запрашивать учебные группы в отсортированном порядке', async () => {
    await service.findStudyGroups();

    expect(
      mockPrismaService.studyGroup.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { name: 'asc' },
          { id: 'asc' },
        ],
      }),
    );
  });

  // BE-27
  it('должен преобразовывать запись БД в объект StudyGroup', async () => {
    const groups = await service.findStudyGroups();

    expect(groups[0]).toBeInstanceOf(StudyGroup);

    expect(groups[0]).toEqual(
      new StudyGroup(
        1,
        'ДЕМО-Б1',
        1,
        'Демонстрационная программа',
        'FULL_TIME',
      ),
    );
  });

  // ==========================================
  // Преподаватели
  // ==========================================

  // BE-28
  it('должен возвращать список преподавателей', async () => {
    const teachers = await service.findTeachers();

    expect(Array.isArray(teachers)).toBe(true);
    expect(teachers).toHaveLength(1);

    expect(
      mockPrismaService.teacher.findMany,
    ).toHaveBeenCalledTimes(1);
  });

  // BE-29
  it('должен запрашивать только активных преподавателей', async () => {
    await service.findTeachers();

    expect(
      mockPrismaService.teacher.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
        },
      }),
    );
  });

  // BE-30
  it('должен запрашивать преподавателей в порядке ФИО', async () => {
    await service.findTeachers();

    expect(
      mockPrismaService.teacher.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { lastName: 'asc' },
          { firstName: 'asc' },
          { middleName: 'asc' },
          { id: 'asc' },
        ],
      }),
    );
  });

  // BE-31
  it('должен преобразовывать запись БД в объект Teacher', async () => {
    const teachers = await service.findTeachers();

    expect(teachers[0]).toBeInstanceOf(Teacher);

    expect(teachers[0]).toEqual(
      new Teacher(
        1,
        'Иванов',
        'Александр',
        'Сергеевич',
        'Иванов Александр Сергеевич',
        null,
      ),
    );
  });

  // BE-32
  it('должен корректно формировать ФИО без отчества', async () => {
    mockPrismaService.teacher.findMany
      .mockResolvedValue([
        {
          ...mockTeacher,
          middleName: null,
        },
      ]);

    const teachers = await service.findTeachers();

    expect(teachers[0].middleName).toBeNull();

    expect(teachers[0].fullName)
      .toBe('Иванов Александр');
  });

  // ==========================================
  // Аудитории
  // ==========================================

  // BE-33
  it('должен возвращать список аудиторий', async () => {
    const classrooms = await service.findClassrooms();

    expect(Array.isArray(classrooms)).toBe(true);
    expect(classrooms).toHaveLength(1);

    expect(
      mockPrismaService.classroom.findMany,
    ).toHaveBeenCalledTimes(1);
  });

  // BE-34
  it('должен запрашивать только активные аудитории', async () => {
    await service.findClassrooms();

    expect(
      mockPrismaService.classroom.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
        },
      }),
    );
  });

  // BE-35
  it('должен запрашивать аудитории в порядке номеров', async () => {
    await service.findClassrooms();

    expect(
      mockPrismaService.classroom.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { number: 'asc' },
          { id: 'asc' },
        ],
      }),
    );
  });

  // BE-36
  it('должен преобразовывать запись БД в объект Classroom', async () => {
    const classrooms = await service.findClassrooms();

    expect(classrooms[0]).toBeInstanceOf(Classroom);

    expect(classrooms[0]).toEqual(
      new Classroom(
        1,
        'ДЕМО-101',
        'Учебная аудитория',
        30,
      ),
    );
  });

  // BE-37
  it('должен корректно обрабатывать отсутствие названия и вместимости аудитории', async () => {
    mockPrismaService.classroom.findMany
      .mockResolvedValue([
        {
          ...mockClassroom,
          name: null,
          capacity: null,
        },
      ]);

    const classrooms = await service.findClassrooms();

    expect(classrooms[0].name).toBeNull();
    expect(classrooms[0].capacity).toBeNull();

    expect(classrooms[0].number)
      .toBe('ДЕМО-101');
  });

  // ==========================================
  // Обработка особых ситуаций
  // ==========================================

  // BE-38
  it('должен возвращать пустые массивы при отсутствии записей в справочниках', async () => {
    mockPrismaService.studyGroup.findMany
      .mockResolvedValue([]);

    mockPrismaService.teacher.findMany
      .mockResolvedValue([]);

    mockPrismaService.classroom.findMany
      .mockResolvedValue([]);

    const groups = await service.findStudyGroups();
    const teachers = await service.findTeachers();
    const classrooms = await service.findClassrooms();

    expect(groups).toEqual([]);
    expect(teachers).toEqual([]);
    expect(classrooms).toEqual([]);
  });

  // BE-39
  it('должен передавать ошибки базы данных вызывающему коду', async () => {
    const error = new Error(
      'Ошибка подключения к базе данных',
    );

    mockPrismaService.studyGroup.findMany
      .mockRejectedValue(error);

    mockPrismaService.teacher.findMany
      .mockRejectedValue(error);

    mockPrismaService.classroom.findMany
      .mockRejectedValue(error);

    await expect(
      service.findStudyGroups(),
    ).rejects.toThrow(error.message);

    await expect(
      service.findTeachers(),
    ).rejects.toThrow(error.message);

    await expect(
      service.findClassrooms(),
    ).rejects.toThrow(error.message);
  });
});
