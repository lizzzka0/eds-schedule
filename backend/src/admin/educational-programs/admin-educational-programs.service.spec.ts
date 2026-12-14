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
  AdminEducationalProgramsService,
} from './admin-educational-programs.service';

import {
  EducationalProgramDto,
} from './dto/educational-program.dto';

describe('AdminEducationalProgramsService', () => {
  // ==========================================
  // Тестовые данные
  // ==========================================

  const program = {
    id: 1,
    name: 'Теология',
  };

  const secondProgram = {
    id: 2,
    name: 'Подготовка служителей Церкви',
  };

  const prismaMock = {
    educationalProgram: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  let service: AdminEducationalProgramsService;

  // ==========================================
  // Создание ошибок Prisma
  // ==========================================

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

    service =
      new AdminEducationalProgramsService(
        prismaMock as unknown as PrismaService,
      );
  });

  // ==========================================
  // Получение образовательных программ
  // ==========================================

  it('BE-301: получает список образовательных программ с сортировкой', async () => {
    const programs = [
      secondProgram,
      program,
    ];

    prismaMock.educationalProgram.findMany
      .mockResolvedValue(programs);

    await expect(
      service.findAll(),
    ).resolves.toEqual(programs);

    expect(
      prismaMock.educationalProgram.findMany,
    ).toHaveBeenCalledWith({
      orderBy: [
        { name: 'asc' },
        { id: 'asc' },
      ],
    });

    expect(
      prismaMock.educationalProgram.findMany,
    ).toHaveBeenCalledTimes(1);
  });

  it('BE-302: возвращает пустой список образовательных программ', async () => {
    prismaMock.educationalProgram.findMany
      .mockResolvedValue([]);

    await expect(
      service.findAll(),
    ).resolves.toEqual([]);
  });

  it('BE-303: получает образовательную программу по идентификатору', async () => {
    prismaMock.educationalProgram.findUnique
      .mockResolvedValue(program);

    await expect(
      service.findOne(1),
    ).resolves.toEqual(program);

    expect(
      prismaMock.educationalProgram.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-304: возвращает ошибку при отсутствии образовательной программы', async () => {
    prismaMock.educationalProgram.findUnique
      .mockResolvedValue(null);

    await expect(
      service.findOne(999),
    ).rejects.toThrow(
      NotFoundException,
    );
  });

  // ==========================================
  // Создание образовательной программы
  // ==========================================

  it('BE-305: создаёт образовательную программу', async () => {
    const dto =
      new EducationalProgramDto(
        'Теология',
      );

    prismaMock.educationalProgram.create
      .mockResolvedValue(program);

    await expect(
      service.create(dto),
    ).resolves.toEqual(program);

    expect(
      prismaMock.educationalProgram.create,
    ).toHaveBeenCalledWith({
      data: {
        name: 'Теология',
      },
    });
  });

  it('BE-306: передаёт нормализованное наименование при создании', async () => {
    const dto =
      EducationalProgramDto.from({
        name: '  Теология  ',
      });

    prismaMock.educationalProgram.create
      .mockResolvedValue(program);

    await expect(
      service.create(dto),
    ).resolves.toEqual(program);

    expect(
      prismaMock.educationalProgram.create,
    ).toHaveBeenCalledWith({
      data: {
        name: 'Теология',
      },
    });
  });

  it('BE-307: обрабатывает дублирование наименования при создании', async () => {
    const dto =
      new EducationalProgramDto(
        'Теология',
      );

    prismaMock.educationalProgram.create
      .mockRejectedValue(
        createPrismaError('P2002'),
      );

    await expect(
      service.create(dto),
    ).rejects.toThrow(
      ConflictException,
    );
  });

  it('BE-308: передаёт неизвестную ошибку при создании', async () => {
    const dto =
      new EducationalProgramDto(
        'Теология',
      );

    const error =
      new Error('Database error');

    prismaMock.educationalProgram.create
      .mockRejectedValue(error);

    await expect(
      service.create(dto),
    ).rejects.toBe(error);
  });

  // ==========================================
  // Редактирование образовательной программы
  // ==========================================

  it('BE-309: обновляет наименование образовательной программы', async () => {
    const dto =
      new EducationalProgramDto(
        'Православная теология',
      );

    const updatedProgram = {
      id: 1,
      name: 'Православная теология',
    };

    prismaMock.educationalProgram.update
      .mockResolvedValue(updatedProgram);

    await expect(
      service.update(1, dto),
    ).resolves.toEqual(updatedProgram);

    expect(
      prismaMock.educationalProgram.update,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },

      data: {
        name: 'Православная теология',
      },
    });
  });

  it('BE-310: допускает сохранение прежнего наименования программы', async () => {
    const dto =
      new EducationalProgramDto(
        program.name,
      );

    prismaMock.educationalProgram.update
      .mockResolvedValue(program);

    await expect(
      service.update(1, dto),
    ).resolves.toEqual(program);

    expect(
      prismaMock.educationalProgram.update,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },

      data: {
        name: program.name,
      },
    });
  });

  it('BE-311: обрабатывает дублирование наименования при редактировании', async () => {
    const dto =
      new EducationalProgramDto(
        secondProgram.name,
      );

    prismaMock.educationalProgram.update
      .mockRejectedValue(
        createPrismaError('P2002'),
      );

    await expect(
      service.update(1, dto),
    ).rejects.toThrow(
      ConflictException,
    );
  });

  it('BE-312: обрабатывает отсутствие редактируемой образовательной программы', async () => {
    const dto =
      new EducationalProgramDto(
        'Теология',
      );

    prismaMock.educationalProgram.update
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.update(999, dto),
    ).rejects.toThrow(
      NotFoundException,
    );
  });

  it('BE-313: передаёт неизвестную ошибку при редактировании', async () => {
    const dto =
      new EducationalProgramDto(
        'Теология',
      );

    const error =
      new Error('Database error');

    prismaMock.educationalProgram.update
      .mockRejectedValue(error);

    await expect(
      service.update(1, dto),
    ).rejects.toBe(error);
  });

  // ==========================================
  // Удаление образовательной программы
  // ==========================================

  it('BE-314: удаляет образовательную программу по идентификатору', async () => {
    prismaMock.educationalProgram.delete
      .mockResolvedValue(program);

    await expect(
      service.remove(1),
    ).resolves.toBeUndefined();

    expect(
      prismaMock.educationalProgram.delete,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });

    expect(
      prismaMock.educationalProgram.delete,
    ).toHaveBeenCalledTimes(1);
  });

  it('BE-315: обрабатывает запрет удаления программы, связанной с учебными группами', async () => {
    prismaMock.educationalProgram.delete
      .mockRejectedValue(
        createPrismaError('P2003'),
      );

    await expect(
      service.remove(1),
    ).rejects.toThrow(
      ConflictException,
    );

    expect(
      prismaMock.educationalProgram.delete,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('BE-316: обрабатывает отсутствие удаляемой образовательной программы', async () => {
    prismaMock.educationalProgram.delete
      .mockRejectedValue(
        createPrismaError('P2025'),
      );

    await expect(
      service.remove(999),
    ).rejects.toThrow(
      NotFoundException,
    );
  });

  it('BE-317: передаёт неизвестную ошибку при удалении', async () => {
    const error =
      new Error('Database error');

    prismaMock.educationalProgram.delete
      .mockRejectedValue(error);

    await expect(
      service.remove(1),
    ).rejects.toBe(error);
  });

  // ==========================================
  // Дополнительная обработка ошибок
  // ==========================================

  it('BE-318: передаёт необработанную ошибку Prisma', async () => {
    const dto =
      new EducationalProgramDto(
        'Теология',
      );

    const error =
      createPrismaError('P2000');

    prismaMock.educationalProgram.create
      .mockRejectedValue(error);

    await expect(
      service.create(dto),
    ).rejects.toBe(error);
  });
});