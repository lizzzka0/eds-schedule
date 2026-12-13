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
  AdminTeachersService,
} from './admin-teachers.service';

import {
  TeacherDto,
} from './dto/teacher.dto';

describe('AdminTeachersService', () => {
  const teacher = {
    id: 1,
    lastName: 'Иванов',
    firstName: 'Александр',
    middleName: 'Сергеевич',
    title: 'Доцент',
    isActive: true,
  };

  const inactiveTeacher = {
    id: 2,
    lastName: 'Петров',
    firstName: 'Михаил',
    middleName: null,
    title: null,
    isActive: false,
  };

  const prismaMock = {
    teacher: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  let service: AdminTeachersService;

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

    service = new AdminTeachersService(
      prismaMock as unknown as PrismaService,
    );
  });

  // ==========================================
  // Получение преподавателей
  // ==========================================

  it('BE-262: возвращает активных и неактивных преподавателей', async () => {
    prismaMock.teacher.findMany
      .mockResolvedValue([
        teacher,
        inactiveTeacher,
      ]);

    await expect(
      service.findAll(),
    ).resolves.toEqual([
      teacher,
      inactiveTeacher,
    ]);

    expect(
      prismaMock.teacher.findMany,
    ).toHaveBeenCalledWith({
      orderBy: [
        { lastName: 'asc' },
        { firstName: 'asc' },
        { middleName: 'asc' },
        { id: 'asc' },
      ],
    });
  });

  it('BE-263: возвращает пустой список преподавателей', async () => {
    prismaMock.teacher.findMany
      .mockResolvedValue([]);

    await expect(
      service.findAll(),
    ).resolves.toEqual([]);
  });

  it('BE-264: получает преподавателя по идентификатору', async () => {
    prismaMock.teacher.findUnique
      .mockResolvedValue(teacher);

    await expect(
      service.findOne(1),
    ).resolves.toEqual(teacher);

    expect(
      prismaMock.teacher.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-265: возвращает ошибку 404 для отсутствующего преподавателя', async () => {
    prismaMock.teacher.findUnique
      .mockResolvedValue(null);

    await expect(
      service.findOne(999),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  // ==========================================
  // Создание преподавателей
  // ==========================================

  it('BE-266: создаёт преподавателя', async () => {
    const dto = new TeacherDto(
      'Иванов',
      'Александр',
      'Сергеевич',
      'Доцент',
      true,
    );

    prismaMock.teacher.create
      .mockResolvedValue(teacher);

    await expect(
      service.create(dto),
    ).resolves.toEqual(teacher);

    expect(
      prismaMock.teacher.create,
    ).toHaveBeenCalledWith({
      data: {
        lastName: 'Иванов',
        firstName: 'Александр',
        middleName: 'Сергеевич',
        title: 'Доцент',
        isActive: true,
      },
    });
  });

  it('BE-267: создаёт преподавателя без необязательных полей', async () => {
    const dto = new TeacherDto(
      'Петров',
      'Михаил',
      null,
      null,
      false,
    );

    prismaMock.teacher.create
      .mockResolvedValue(inactiveTeacher);

    await expect(
      service.create(dto),
    ).resolves.toEqual(
      inactiveTeacher,
    );

    expect(
      prismaMock.teacher.create,
    ).toHaveBeenCalledWith({
      data: {
        lastName: 'Петров',
        firstName: 'Михаил',
        middleName: null,
        title: null,
        isActive: false,
      },
    });
  });

  it('BE-268: допускает создание преподавателей с одинаковым ФИО', async () => {
    const dto = new TeacherDto(
      'Иванов',
      'Александр',
      'Сергеевич',
      'Доцент',
      true,
    );

    const secondTeacher = {
      ...teacher,
      id: 3,
    };

    prismaMock.teacher.create
      .mockResolvedValueOnce(teacher)
      .mockResolvedValueOnce(secondTeacher);

    const firstResult =
      await service.create(dto);

    const secondResult =
      await service.create(dto);

    expect(firstResult).toEqual(teacher);
    expect(secondResult).toEqual(secondTeacher);

    expect(firstResult.id)
      .not.toBe(secondResult.id);

    expect(
      prismaMock.teacher.create,
    ).toHaveBeenCalledTimes(2);
  });

  it('BE-269: не скрывает неизвестную ошибку создания', async () => {
    const dto = new TeacherDto(
      'Иванов',
      'Александр',
      null,
      null,
      true,
    );

    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.teacher.create
      .mockRejectedValue(error);

    await expect(
      service.create(dto),
    ).rejects.toBe(error);
  });

  // ==========================================
  // Редактирование преподавателей
  // ==========================================

  it('BE-270: обновляет сведения и статус преподавателя', async () => {
    const dto = new TeacherDto(
      'Иванов',
      'Михаил',
      'Сергеевич',
      'Профессор',
      false,
    );

    const updatedTeacher = {
      id: 1,
      lastName: dto.lastName,
      firstName: dto.firstName,
      middleName: dto.middleName,
      title: dto.title,
      isActive: dto.isActive,
    };

    prismaMock.teacher.update
      .mockResolvedValue(updatedTeacher);

    await expect(
      service.update(1, dto),
    ).resolves.toEqual(updatedTeacher);

    expect(
      prismaMock.teacher.update,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
      data: {
        lastName: 'Иванов',
        firstName: 'Михаил',
        middleName: 'Сергеевич',
        title: 'Профессор',
        isActive: false,
      },
    });
  });

  it('BE-271: очищает необязательные поля преподавателя', async () => {
    const dto = new TeacherDto(
      'Иванов',
      'Александр',
      null,
      null,
      true,
    );

    const updatedTeacher = {
      ...teacher,
      middleName: null,
      title: null,
    };

    prismaMock.teacher.update
      .mockResolvedValue(updatedTeacher);

    await expect(
      service.update(1, dto),
    ).resolves.toEqual(updatedTeacher);

    expect(
      prismaMock.teacher.update,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
      data: {
        lastName: 'Иванов',
        firstName: 'Александр',
        middleName: null,
        title: null,
        isActive: true,
      },
    });
  });

  it('BE-272: повторно активирует преподавателя', async () => {
    const dto = new TeacherDto(
      'Петров',
      'Михаил',
      null,
      null,
      true,
    );

    const activatedTeacher = {
      ...inactiveTeacher,
      isActive: true,
    };

    prismaMock.teacher.update
      .mockResolvedValue(activatedTeacher);

    await expect(
      service.update(2, dto),
    ).resolves.toEqual(
      activatedTeacher,
    );

    expect(
      prismaMock.teacher.update,
    ).toHaveBeenCalledWith({
      where: {
        id: 2,
      },
      data: {
        lastName: 'Петров',
        firstName: 'Михаил',
        middleName: null,
        title: null,
        isActive: true,
      },
    });
  });

  it('BE-273: обрабатывает обновление отсутствующего преподавателя', async () => {
    const dto = new TeacherDto(
      'Иванов',
      'Александр',
      null,
      null,
      true,
    );

    prismaMock.teacher.update
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.update(999, dto),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BE-274: не скрывает неизвестную ошибку обновления', async () => {
    const dto = new TeacherDto(
      'Иванов',
      'Александр',
      null,
      null,
      true,
    );

    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.teacher.update
      .mockRejectedValue(error);

    await expect(
      service.update(1, dto),
    ).rejects.toBe(error);
  });

  // ==========================================
  // Удаление преподавателей
  // ==========================================

  it('BE-275: удаляет преподавателя по идентификатору', async () => {
    prismaMock.teacher.delete
      .mockResolvedValue(teacher);

    await expect(
      service.remove(1),
    ).resolves.toBeUndefined();

    expect(
      prismaMock.teacher.delete,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-276: обрабатывает запрет удаления связанного преподавателя', async () => {
    prismaMock.teacher.delete
      .mockRejectedValue(
        createPrismaError('P2003'),
      );

    await expect(
      service.remove(1),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('BE-277: обрабатывает удаление отсутствующего преподавателя', async () => {
    prismaMock.teacher.delete
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.remove(999),
    ).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BE-278: не скрывает неизвестную ошибку удаления', async () => {
    const error = new Error(
      'Ошибка подключения к базе',
    );

    prismaMock.teacher.delete
      .mockRejectedValue(error);

    await expect(
      service.remove(1),
    ).rejects.toBe(error);
  });
});