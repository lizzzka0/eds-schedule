import {
  BadRequestException,
} from '@nestjs/common';

import {
  AdminEducationalProgramsController,
} from './admin-educational-programs.controller';

import type {
  AdminEducationalProgramsService,
} from './admin-educational-programs.service';

import {
  EducationalProgramDto,
} from './dto/educational-program.dto';

describe('AdminEducationalProgramsController', () => {
  // ==========================================
  // Тестовые данные
  // ==========================================

  const data = {
    name: 'Теология',
  };

  const program = {
    id: 1,
    ...data,
  };

  const serviceMock = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  let controller: AdminEducationalProgramsController;

  beforeEach(() => {
    jest.resetAllMocks();

    controller =
      new AdminEducationalProgramsController(
        serviceMock as unknown as
          AdminEducationalProgramsService,
      );
  });

  // ==========================================
  // Получение образовательных программ
  // ==========================================

  it('BE-319: получает список образовательных программ через сервис', async () => {
    serviceMock.findAll
      .mockResolvedValue([program]);

    await expect(
      controller.findAll(),
    ).resolves.toEqual([program]);

    expect(serviceMock.findAll)
      .toHaveBeenCalledTimes(1);
  });

  it('BE-320: передаёт числовой идентификатор программы в сервис', async () => {
    serviceMock.findOne
      .mockResolvedValue(program);

    await expect(
      controller.findOne('1'),
    ).resolves.toEqual(program);

    expect(serviceMock.findOne)
      .toHaveBeenCalledWith(1);
  });

  it('BE-321: отклоняет некорректные идентификаторы', async () => {
    const invalidIds = [
      '',
      '0',
      '-1',
      '01',
      '1.5',
      'abc',
      '2147483648',
      '9007199254740992',
    ];

    for (const id of invalidIds) {
      await expect(
        controller.findOne(id),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      await expect(
        controller.update(id, data),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }

    expect(serviceMock.findOne)
      .not.toHaveBeenCalled();

    expect(serviceMock.update)
      .not.toHaveBeenCalled();
  });

  it('BE-322: допускает максимальный корректный идентификатор', async () => {
    const maxId = 2147483647;

    const result = {
      ...program,
      id: maxId,
    };

    serviceMock.findOne
      .mockResolvedValue(result);

    await expect(
      controller.findOne(String(maxId)),
    ).resolves.toEqual(result);

    expect(serviceMock.findOne)
      .toHaveBeenCalledWith(maxId);
  });

  // ==========================================
  // Создание образовательной программы
  // ==========================================

  it('BE-323: валидирует данные и создаёт образовательную программу', async () => {
    serviceMock.create
      .mockResolvedValue(program);

    await expect(
      controller.create(data),
    ).resolves.toEqual(program);

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        expect.any(EducationalProgramDto),
      );

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        new EducationalProgramDto(
          'Теология',
        ),
      );
  });

  it('BE-324: нормализует наименование перед созданием программы', async () => {
    serviceMock.create
      .mockResolvedValue(program);

    await expect(
      controller.create({
        name: '  Теология  ',
      }),
    ).resolves.toEqual(program);

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        new EducationalProgramDto(
          'Теология',
        ),
      );
  });

  // ==========================================
  // Редактирование образовательной программы
  // ==========================================

  it('BE-325: валидирует данные и обновляет образовательную программу', async () => {
    const updatedData = {
      name: 'Православная теология',
    };

    const updatedProgram = {
      id: 1,
      ...updatedData,
    };

    serviceMock.update
      .mockResolvedValue(updatedProgram);

    await expect(
      controller.update(
        '1',
        updatedData,
      ),
    ).resolves.toEqual(updatedProgram);

    expect(serviceMock.update)
      .toHaveBeenCalledWith(
        1,
        new EducationalProgramDto(
          updatedData.name,
        ),
      );
  });

  it('BE-326: нормализует наименование перед редактированием программы', async () => {
    const updatedProgram = {
      id: 1,
      name: 'Православная теология',
    };

    serviceMock.update
      .mockResolvedValue(updatedProgram);

    await expect(
      controller.update(
        '1',
        {
          name: '  Православная теология  ',
        },
      ),
    ).resolves.toEqual(updatedProgram);

    expect(serviceMock.update)
      .toHaveBeenCalledWith(
        1,
        new EducationalProgramDto(
          'Православная теология',
        ),
      );
  });

  it('BE-327: отклоняет некорректные данные до вызова сервиса', async () => {
    const invalidInputs = [
      null,
      undefined,
      [],
      {},
      {
        name: '',
      },
      {
        name: '   ',
      },
      {
        name: 123,
      },
      {
        name: null,
      },
      {
        name: 'А'.repeat(256),
      },
    ];

    for (const input of invalidInputs) {
      await expect(
        controller.create(input),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      await expect(
        controller.update(
          '1',
          input,
        ),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }

    expect(serviceMock.create)
      .not.toHaveBeenCalled();

    expect(serviceMock.update)
      .not.toHaveBeenCalled();
  });

  // ==========================================
  // Удаление образовательной программы
  // ==========================================

  it('BE-328: передаёт идентификатор программы для удаления', async () => {
    serviceMock.remove
      .mockResolvedValue(undefined);

    await expect(
      controller.remove('1'),
    ).resolves.toBeUndefined();

    expect(serviceMock.remove)
      .toHaveBeenCalledWith(1);

    expect(serviceMock.remove)
      .toHaveBeenCalledTimes(1);
  });

  it('BE-329: запрещает удаление программы с некорректным идентификатором', async () => {
    const invalidIds = [
      '',
      '0',
      '-1',
      '01',
      '1.5',
      'abc',
      '2147483648',
      '9007199254740992',
    ];

    for (const id of invalidIds) {
      await expect(
        controller.remove(id),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }

    expect(serviceMock.remove)
      .not.toHaveBeenCalled();
  });

  // ==========================================
  // Дополнительная проверка входных данных
  // ==========================================

  it('BE-330: не передаёт дополнительные поля входного объекта в сервис', async () => {
    serviceMock.create
      .mockResolvedValue(program);

    await expect(
      controller.create({
        id: 999,
        name: 'Теология',
        isActive: false,
        studyGroups: [],
      }),
    ).resolves.toEqual(program);

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        new EducationalProgramDto(
          'Теология',
        ),
      );

    serviceMock.update
      .mockResolvedValue(program);

    await expect(
      controller.update(
        '1',
        {
          id: 999,
          name: 'Теология',
          isActive: false,
          studyGroups: [],
        },
      ),
    ).resolves.toEqual(program);

    expect(serviceMock.update)
      .toHaveBeenCalledWith(
        1,
        new EducationalProgramDto(
          'Теология',
        ),
      );
  });
});