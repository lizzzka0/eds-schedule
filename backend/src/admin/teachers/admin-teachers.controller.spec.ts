import {
  BadRequestException,
} from '@nestjs/common';

import {
  AdminTeachersController,
} from './admin-teachers.controller';

import type {
  AdminTeachersService,
} from './admin-teachers.service';

import {
  TeacherDto,
} from './dto/teacher.dto';

describe('AdminTeachersController', () => {
  const data = {
    lastName: 'Иванов',
    firstName: 'Александр',
    middleName: 'Сергеевич',
    title: 'Доцент',
    isActive: true,
  };

  const teacher = {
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

  let controller: AdminTeachersController;

  beforeEach(() => {
    jest.resetAllMocks();

    controller =
      new AdminTeachersController(
        serviceMock as unknown as
          AdminTeachersService,
      );
  });

  // ==========================================
  // Получение преподавателей
  // ==========================================

  it('BE-279: получает список преподавателей через сервис', async () => {
    serviceMock.findAll
      .mockResolvedValue([teacher]);

    await expect(
      controller.findAll(),
    ).resolves.toEqual([teacher]);

    expect(serviceMock.findAll)
      .toHaveBeenCalledTimes(1);
  });

  it('BE-280: передаёт числовой идентификатор в сервис', async () => {
    serviceMock.findOne
      .mockResolvedValue(teacher);

    await expect(
      controller.findOne('1'),
    ).resolves.toEqual(teacher);

    expect(serviceMock.findOne)
      .toHaveBeenCalledWith(1);
  });

  it('BE-281: отклоняет некорректные идентификаторы', async () => {
    for (const id of [
      '',
      '0',
      '-1',
      '1.5',
      'abc',
      '01',
      '2147483648',
      '9007199254740992',
    ]) {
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

  it('BE-282: допускает максимальный корректный идентификатор', async () => {
    const maxId = 2147483647;

    const result = {
      ...teacher,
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
  // Создание преподавателей
  // ==========================================

  it('BE-283: валидирует данные и создаёт преподавателя', async () => {
    serviceMock.create
      .mockResolvedValue(teacher);

    await expect(
      controller.create(data),
    ).resolves.toEqual(teacher);

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        expect.any(TeacherDto),
      );

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        TeacherDto.from(data),
      );
  });

  it('BE-284: нормализует данные перед передачей в сервис', async () => {
    const input = {
      lastName: ' Иванов ',
      firstName: ' Александр ',
      middleName: '   ',
      title: '',
      isActive: true,
    };

    const normalizedData = {
      lastName: 'Иванов',
      firstName: 'Александр',
      middleName: null,
      title: null,
      isActive: true,
    };

    const result = {
      id: 1,
      ...normalizedData,
    };

    serviceMock.create
      .mockResolvedValue(result);

    await expect(
      controller.create(input),
    ).resolves.toEqual(result);

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        new TeacherDto(
          'Иванов',
          'Александр',
          null,
          null,
          true,
        ),
      );
  });

  // ==========================================
  // Редактирование преподавателей
  // ==========================================

  it('BE-285: валидирует данные и обновляет преподавателя', async () => {
    const updatedData = {
      ...data,
      firstName: 'Михаил',
      title: 'Профессор',
      isActive: false,
    };

    const updatedTeacher = {
      id: 1,
      ...updatedData,
    };

    serviceMock.update
      .mockResolvedValue(updatedTeacher);

    await expect(
      controller.update(
        '1',
        updatedData,
      ),
    ).resolves.toEqual(updatedTeacher);

    expect(serviceMock.update)
      .toHaveBeenCalledWith(
        1,
        TeacherDto.from(updatedData),
      );
  });

  it('BE-286: отклоняет некорректные данные до вызова сервиса', async () => {
    const invalidInputs = [
      null,
      {},
      {
        ...data,
        lastName: '',
      },
      {
        ...data,
        firstName: '',
      },
      {
        ...data,
        middleName: 123,
      },
      {
        ...data,
        title: 123,
      },
      {
        ...data,
        isActive: 'true',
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
  // Удаление преподавателей
  // ==========================================

  it('BE-287: передаёт идентификатор преподавателя для удаления', async () => {
    serviceMock.remove
      .mockResolvedValue(undefined);

    await expect(
      controller.remove('1'),
    ).resolves.toBeUndefined();

    expect(serviceMock.remove)
      .toHaveBeenCalledWith(1);
  });

  it('BE-288: запрещает удаление с некорректным идентификатором', async () => {
    for (const id of [
      '',
      '0',
      '-1',
      'abc',
      '1.5',
      '01',
      '2147483648',
      '9007199254740992',
    ]) {
      await expect(
        controller.remove(id),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }

    expect(serviceMock.remove)
      .not.toHaveBeenCalled();
  });
});