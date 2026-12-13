import {
  BadRequestException,
} from '@nestjs/common';

import {
  AdminDisciplinesController,
} from './admin-disciplines.controller';

import type {
  AdminDisciplinesService,
} from './admin-disciplines.service';

import {
  DisciplineDto,
} from './dto/discipline.dto';

describe('AdminDisciplinesController', () => {
  const data = {
    name: 'История Церкви',
    shortName: 'ИЦ',
    isActive: true,
  };

  const discipline = {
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

  let controller: AdminDisciplinesController;

  beforeEach(() => {
    jest.resetAllMocks();

    controller =
      new AdminDisciplinesController(
        serviceMock as unknown as
          AdminDisciplinesService,
      );
  });

  // ==========================================
  // Получение дисциплин
  // ==========================================

  it('BE-232: получает список дисциплин через сервис', async () => {
    serviceMock.findAll
      .mockResolvedValue([discipline]);

    await expect(
      controller.findAll(),
    ).resolves.toEqual([discipline]);

    expect(serviceMock.findAll)
      .toHaveBeenCalledTimes(1);
  });

  it('BE-233: передаёт числовой идентификатор в сервис', async () => {
    serviceMock.findOne
      .mockResolvedValue(discipline);

    await expect(
      controller.findOne('1'),
    ).resolves.toEqual(discipline);

    expect(serviceMock.findOne)
      .toHaveBeenCalledWith(1);
  });

  it('BE-234: отклоняет некорректные идентификаторы', async () => {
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

  // ==========================================
  // Создание и редактирование дисциплин
  // ==========================================

  it('BE-235: валидирует данные и создаёт дисциплину', async () => {
    serviceMock.create
      .mockResolvedValue(discipline);

    await expect(
      controller.create(data),
    ).resolves.toEqual(discipline);

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        expect.any(DisciplineDto),
      );

    expect(serviceMock.create)
      .toHaveBeenCalledWith(
        DisciplineDto.from(data),
      );
  });

  it('BE-236: валидирует данные и обновляет дисциплину', async () => {
    const updatedData = {
      ...data,
      name: 'Общая история Церкви',
      shortName: 'ОИЦ',
      isActive: false,
    };

    const updatedDiscipline = {
      id: 1,
      ...updatedData,
    };

    serviceMock.update
      .mockResolvedValue(
        updatedDiscipline,
      );

    await expect(
      controller.update(
        '1',
        updatedData,
      ),
    ).resolves.toEqual(
      updatedDiscipline,
    );

    expect(serviceMock.update)
      .toHaveBeenCalledWith(
        1,
        DisciplineDto.from(updatedData),
      );
  });

  it('BE-237: отклоняет некорректные данные до вызова сервиса', async () => {
    const invalidData = {
      ...data,
      name: '',
      shortName: 123,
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
  // Удаление дисциплин
  // ==========================================

  it('BE-238: передаёт идентификатор дисциплины для удаления', async () => {
    serviceMock.remove
      .mockResolvedValue(undefined);

    await expect(
      controller.remove('1'),
    ).resolves.toBeUndefined();

    expect(serviceMock.remove)
      .toHaveBeenCalledWith(1);
  });

  it('BE-239: запрещает удаление с некорректным идентификатором', async () => {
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