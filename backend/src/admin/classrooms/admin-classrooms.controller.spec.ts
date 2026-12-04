import {
  BadRequestException,
} from '@nestjs/common';

import {
  AdminClassroomsController,
} from './admin-classrooms.controller';

import type {
  AdminClassroomsService,
} from './admin-classrooms.service';

import {
  ClassroomDto,
} from './dto/classroom.dto';

describe('AdminClassroomsController', () => {
  const data = {
    number: '101',
    name: 'Учебная аудитория',
    capacity: 30,
    isActive: true,
  };

  const classroom = {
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

  let controller: AdminClassroomsController;

  beforeEach(() => {
    jest.resetAllMocks();

    controller =
      new AdminClassroomsController(
        serviceMock as unknown as
          AdminClassroomsService,
      );
  });

  it('BE-194: получает список аудиторий через сервис', async () => {
    serviceMock.findAll
      .mockResolvedValue([classroom]);

    await expect(
      controller.findAll(),
    ).resolves.toEqual([classroom]);

    expect(serviceMock.findAll)
      .toHaveBeenCalledTimes(1);
  });

  it('BE-195: передаёт числовой идентификатор в сервис', async () => {
    serviceMock.findOne
      .mockResolvedValue(classroom);

    await expect(
      controller.findOne('1'),
    ).resolves.toEqual(classroom);

    expect(serviceMock.findOne)
      .toHaveBeenCalledWith(1);
  });

  it('BE-196: отклоняет некорректные идентификаторы', async () => {
    for (const id of [
      '',
      '0',
      '-1',
      '1.5',
      'abc',
      '01',
      '2147483648',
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

  it('BE-197: валидирует данные и создаёт аудиторию', async () => {
    serviceMock.create
      .mockResolvedValue(classroom);

    await expect(
      controller.create(data),
    ).resolves.toEqual(classroom);

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        expect.any(ClassroomDto),
      );

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        ClassroomDto.from(data),
      );
  });

  it('BE-198: валидирует данные и обновляет аудиторию', async () => {
    const updatedData = {
      ...data,
      capacity: 40,
      isActive: false,
    };

    const updatedClassroom = {
      id: 1,
      ...updatedData,
    };

    serviceMock.update
      .mockResolvedValue(
        updatedClassroom,
      );

    await expect(
      controller.update(
        '1',
        updatedData,
      ),
    ).resolves.toEqual(
      updatedClassroom,
    );

    expect(serviceMock.update)
      .toHaveBeenCalledWith(
        1,
        ClassroomDto.from(updatedData),
      );
  });

  it('BE-199: отклоняет некорректные данные до вызова сервиса', async () => {
    const invalidData = {
      ...data,
      number: '',
      capacity: -1,
    };

    await expect(
      controller.create(invalidData),
    ).rejects.toBeInstanceOf(
      BadRequestException,
    );

    await expect(
      controller.update(
        '1',
        invalidData,
      ),
    ).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(serviceMock.create)
      .not.toHaveBeenCalled();

    expect(serviceMock.update)
      .not.toHaveBeenCalled();
  });

  // ==========================================
  // Тестирование удаления аудиторий
  // ==========================================

  it('BE-204: передаёт идентификатор аудитории для удаления', async () => {
    serviceMock.remove
      .mockResolvedValue(undefined);

    await expect(
      controller.remove('1'),
    ).resolves.toBeUndefined();

    expect(serviceMock.remove)
      .toHaveBeenCalledWith(1);
  });

  it('BE-205: запрещает удаление с некорректным идентификатором', async () => {
    for (const id of [
      '',
      '0',
      '-1',
      'abc',
      '1.5',
      '01',
      '2147483648',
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
