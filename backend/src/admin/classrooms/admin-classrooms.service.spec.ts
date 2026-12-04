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
  AdminClassroomsService,
} from './admin-classrooms.service';

import {
  ClassroomDto,
} from './dto/classroom.dto';

describe('AdminClassroomsService', () => {
  const classroom = {
    id: 1,
    number: '101',
    name: 'Учебная аудитория',
    capacity: 30,
    isActive: true,
  };

  const inactiveClassroom = {
    id: 2,
    number: '102',
    name: null,
    capacity: 20,
    isActive: false,
  };

  const prismaMock = {
    classroom: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  let service: AdminClassroomsService;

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

    service = new AdminClassroomsService(
      prismaMock as unknown as PrismaService,
    );
  });

  it('BE-184: возвращает активные и неактивные аудитории', async () => {
    prismaMock.classroom.findMany
      .mockResolvedValue([
        classroom,
        inactiveClassroom,
      ]);

    await expect(
      service.findAll(),
    ).resolves.toEqual([
      classroom,
      inactiveClassroom,
    ]);

    expect(
      prismaMock.classroom.findMany,
    ).toHaveBeenCalledWith({
      orderBy: [
        { number: 'asc' },
        { id: 'asc' },
      ],
    });
  });

  it('BE-185: получает аудиторию по идентификатору', async () => {
    prismaMock.classroom.findUnique
      .mockResolvedValue(classroom);

    await expect(
      service.findOne(1),
    ).resolves.toEqual(classroom);

    expect(
      prismaMock.classroom.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-186: возвращает ошибку 404 для отсутствующей аудитории', async () => {
    prismaMock.classroom.findUnique
      .mockResolvedValue(null);

    await expect(
      service.findOne(999),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BE-187: создаёт аудиторию', async () => {
    const dto = new ClassroomDto(
      '101',
      'Учебная аудитория',
      30,
      true,
    );

    prismaMock.classroom.create
      .mockResolvedValue(classroom);

    await expect(
      service.create(dto),
    ).resolves.toEqual(classroom);

    expect(
      prismaMock.classroom.create,
    ).toHaveBeenCalledWith({
      data: {
        number: '101',
        name: 'Учебная аудитория',
        capacity: 30,
        isActive: true,
      },
    });
  });

  it('BE-188: обновляет данные и статус активности аудитории', async () => {
    const dto = new ClassroomDto(
      '101-А',
      'Обновлённая аудитория',
      40,
      false,
    );

    const updatedClassroom = {
      id: 1,
      number: dto.number,
      name: dto.name,
      capacity: dto.capacity,
      isActive: dto.isActive,
    };

    prismaMock.classroom.update
      .mockResolvedValue(updatedClassroom);

    await expect(
      service.update(1, dto),
    ).resolves.toEqual(
      updatedClassroom,
    );

    expect(
      prismaMock.classroom.update,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
      data: {
        number: '101-А',
        name: 'Обновлённая аудитория',
        capacity: 40,
        isActive: false,
      },
    });
  });

  it('BE-189: обрабатывает дублирование номера при создании', async () => {
    const dto = new ClassroomDto(
      '101',
      null,
      30,
      true,
    );

    prismaMock.classroom.create
      .mockRejectedValue(
        createPrismaError('P2002'),
      );

    await expect(
      service.create(dto),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('BE-190: обрабатывает дублирование номера при обновлении', async () => {
    const dto = new ClassroomDto(
      '102',
      null,
      30,
      true,
    );

    prismaMock.classroom.update
      .mockRejectedValue(
        createPrismaError('P2002'),
      );

    await expect(
      service.update(1, dto),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('BE-191: обрабатывает обновление отсутствующей аудитории', async () => {
    const dto = new ClassroomDto(
      '101',
      null,
      30,
      true,
    );

    prismaMock.classroom.update
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.update(999, dto),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BE-192: не скрывает неизвестную ошибку создания', async () => {
    const dto = new ClassroomDto(
      '101',
      null,
      30,
      true,
    );

    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.classroom.create
      .mockRejectedValue(error);

    await expect(
      service.create(dto),
    ).rejects.toBe(error);
  });

  it('BE-193: не скрывает неизвестную ошибку обновления', async () => {
    const dto = new ClassroomDto(
      '101',
      null,
      30,
      true,
    );

    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.classroom.update
      .mockRejectedValue(error);

    await expect(
      service.update(1, dto),
    ).rejects.toBe(error);
  });

  // ==========================================
  // Тестирование удаления аудиторий
  // ==========================================

  it('BE-200: удаляет аудиторию по идентификатору', async () => {
    prismaMock.classroom.delete
      .mockResolvedValue(classroom);

    await expect(
      service.remove(1),
    ).resolves.toBeUndefined();

    expect(
      prismaMock.classroom.delete,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-201: запрещает удаление связанной аудитории', async () => {
    prismaMock.classroom.delete
      .mockRejectedValue(
        createPrismaError('P2003'),
      );

    await expect(
      service.remove(1),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('BE-202: обрабатывает удаление отсутствующей аудитории', async () => {
    prismaMock.classroom.delete
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.remove(999),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BE-203: не скрывает неизвестную ошибку удаления', async () => {
    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.classroom.delete
      .mockRejectedValue(error);

    await expect(
      service.remove(1),
    ).rejects.toBe(error);
  });
});
