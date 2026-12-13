import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
} from '../../generated/prisma/client.js';

import type {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  AdminDisciplinesService,
} from './admin-disciplines.service';

import {
  DisciplineDto,
} from './dto/discipline.dto';

describe('AdminDisciplinesService', () => {
  const discipline = {
    id: 1,
    name: 'История Церкви',
    shortName: 'ИЦ',
    isActive: true,
  };

  const inactiveDiscipline = {
    id: 2,
    name: 'Древние языки',
    shortName: null,
    isActive: false,
  };

  const prismaMock = {
    discipline: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  let service: AdminDisciplinesService;

  function createPrismaError(
    code: string,
  ): Prisma.PrismaClientKnownRequestError {
    return new Prisma.PrismaClientKnownRequestError(
      'Test database error',
      {
        code,
        clientVersion: 'test',
      },
    );
  }

  beforeEach(() => {
    jest.resetAllMocks();

    service = new AdminDisciplinesService(
      prismaMock as unknown as PrismaService,
    );
  });

  // ==========================================
  // Получение дисциплин
  // ==========================================

  it('BE-218: возвращает активные и неактивные дисциплины', async () => {
    prismaMock.discipline.findMany
      .mockResolvedValue([
        inactiveDiscipline,
        discipline,
      ]);

    await expect(
      service.findAll(),
    ).resolves.toEqual([
      inactiveDiscipline,
      discipline,
    ]);

    expect(
      prismaMock.discipline.findMany,
    ).toHaveBeenCalledWith({
      orderBy: [
        { name: 'asc' },
        { id: 'asc' },
      ],
    });
  });

  it('BE-219: получает дисциплину по идентификатору', async () => {
    prismaMock.discipline.findUnique
      .mockResolvedValue(discipline);

    await expect(
      service.findOne(1),
    ).resolves.toEqual(discipline);

    expect(
      prismaMock.discipline.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-220: возвращает ошибку 404 для отсутствующей дисциплины', async () => {
    prismaMock.discipline.findUnique
      .mockResolvedValue(null);

    await expect(
      service.findOne(999),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  // ==========================================
  // Создание и редактирование дисциплин
  // ==========================================

  it('BE-221: создаёт дисциплину', async () => {
    const dto = new DisciplineDto(
      'История Церкви',
      'ИЦ',
      true,
    );

    prismaMock.discipline.create
      .mockResolvedValue(discipline);

    await expect(
      service.create(dto),
    ).resolves.toEqual(discipline);

    expect(
      prismaMock.discipline.create,
    ).toHaveBeenCalledWith({
      data: {
        name: 'История Церкви',
        shortName: 'ИЦ',
        isActive: true,
      },
    });
  });

  it('BE-222: обновляет данные и статус активности дисциплины', async () => {
    const dto = new DisciplineDto(
      'Общая история Церкви',
      'ОИЦ',
      false,
    );

    const updatedDiscipline = {
      id: 1,
      name: dto.name,
      shortName: dto.shortName,
      isActive: dto.isActive,
    };

    prismaMock.discipline.update
      .mockResolvedValue(updatedDiscipline);

    await expect(
      service.update(1, dto),
    ).resolves.toEqual(
      updatedDiscipline,
    );

    expect(
      prismaMock.discipline.update,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
      data: {
        name: 'Общая история Церкви',
        shortName: 'ОИЦ',
        isActive: false,
      },
    });
  });

  it('BE-223: обрабатывает дублирование наименования при создании', async () => {
    const dto = new DisciplineDto(
      'История Церкви',
      null,
      true,
    );

    prismaMock.discipline.create
      .mockRejectedValue(
        createPrismaError('P2002'),
      );

    await expect(
      service.create(dto),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('BE-224: обрабатывает дублирование наименования при обновлении', async () => {
    const dto = new DisciplineDto(
      'Древние языки',
      null,
      true,
    );

    prismaMock.discipline.update
      .mockRejectedValue(
        createPrismaError('P2002'),
      );

    await expect(
      service.update(1, dto),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('BE-225: обрабатывает обновление отсутствующей дисциплины', async () => {
    const dto = new DisciplineDto(
      'История Церкви',
      null,
      true,
    );

    prismaMock.discipline.update
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.update(999, dto),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BE-226: не скрывает неизвестную ошибку создания', async () => {
    const dto = new DisciplineDto(
      'История Церкви',
      null,
      true,
    );

    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.discipline.create
      .mockRejectedValue(error);

    await expect(
      service.create(dto),
    ).rejects.toBe(error);
  });

  it('BE-227: не скрывает неизвестную ошибку обновления', async () => {
    const dto = new DisciplineDto(
      'История Церкви',
      null,
      true,
    );

    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.discipline.update
      .mockRejectedValue(error);

    await expect(
      service.update(1, dto),
    ).rejects.toBe(error);
  });

  // ==========================================
  // Удаление дисциплин
  // ==========================================

  it('BE-228: удаляет дисциплину по идентификатору', async () => {
    prismaMock.discipline.delete
      .mockResolvedValue(discipline);

    await expect(
      service.remove(1),
    ).resolves.toBeUndefined();

    expect(
      prismaMock.discipline.delete,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-229: обрабатывает запрет удаления связанной дисциплины', async () => {
    prismaMock.discipline.delete
      .mockRejectedValue(
        createPrismaError('P2003'),
      );

    await expect(
      service.remove(1),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('BE-230: обрабатывает удаление отсутствующей дисциплины', async () => {
    prismaMock.discipline.delete
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.remove(999),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BE-231: не скрывает неизвестную ошибку удаления', async () => {
    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.discipline.delete
      .mockRejectedValue(error);

    await expect(
      service.remove(1),
    ).rejects.toBe(error);
  });
});