
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fetchAdminClassrooms,
  fetchAdminClassroom,
  createClassroom,
  updateClassroom,
  deleteClassroom,
} from './admin-classrooms';

import { ApiError } from './client';

import type {
  AdminClassroom,
  ClassroomInput,
} from '../types/admin-classroom';

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

const ENDPOINT =
  `${API_URL}/api/admin/classrooms`;

const classroom: AdminClassroom = {
  id: 1,
  number: '101',
  name: 'Учебная аудитория',
  capacity: 30,
  isActive: true,
};

const inactiveClassroom: AdminClassroom = {
  id: 2,
  number: '102',
  name: null,
  capacity: null,
  isActive: false,
};

const classroomInput: ClassroomInput = {
  number: '101',
  name: 'Учебная аудитория',
  capacity: 30,
  isActive: true,
};

const fetchMock = vi.fn<typeof fetch>();

describe('Административный API аудиторий', () => {
  beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ==========================================
  // Получение аудиторий
  // ==========================================

  it('FE-182: получает активные и неактивные аудитории', async () => {
    const classrooms = [
      classroom,
      inactiveClassroom,
    ];

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(classrooms), {
        status: 200,
      }),
    );

    await expect(
      fetchAdminClassrooms(),
    ).resolves.toEqual(classrooms);

    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'GET',
        credentials: 'include',
        signal: undefined,
      },
    );
  });

  it('FE-183: корректно обрабатывает пустой справочник', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
      }),
    );

    await expect(
      fetchAdminClassrooms(),
    ).resolves.toEqual([]);
  });

  it('FE-184: передаёт сигнал отмены при получении списка', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
      }),
    );

    await fetchAdminClassrooms(
      controller.signal,
    );

        expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
      },
    );
  });

  // ==========================================
  // Получение отдельной аудитории
  // ==========================================

  it('FE-185: получает аудиторию по идентификатору', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(classroom), {
        status: 200,
      }),
    );

    await expect(
      fetchAdminClassroom(1),
    ).resolves.toEqual(classroom);

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'GET',
        credentials: 'include',
        signal: undefined,
      },
    );
  });

  it('FE-186: передаёт сигнал отмены при получении аудитории', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(classroom), {
        status: 200,
      }),
    );

    await fetchAdminClassroom(
      1,
      controller.signal,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
      },
    );
  });

  it('FE-187: обрабатывает отсутствие аудитории', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      fetchAdminClassroom(999),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
    });
  });

  // ==========================================
  // Создание аудитории
  // ==========================================

  it('FE-188: создаёт аудиторию и передаёт корректное тело запроса', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(classroom), {
        status: 201,
      }),
    );

    await expect(
      createClassroom(classroomInput),
    ).resolves.toEqual(classroom);

    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'POST',
        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(classroomInput),
      },
    );
  });

  it('FE-189: создаёт аудиторию с необязательными полями', async () => {
    const input: ClassroomInput = {
      number: '102',
      name: null,
      capacity: null,
      isActive: false,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(inactiveClassroom),
        {
          status: 201,
        },
      ),
    );

    await expect(
      createClassroom(input),
    ).resolves.toEqual(inactiveClassroom);

    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'POST',
        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(input),
      },
    );
  });

  it('FE-190: обрабатывает конфликт номера аудитории', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 409,
      }),
    );

    await expect(
      createClassroom(classroomInput),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
    });
  });

  it('FE-191: обрабатывает некорректные данные аудитории', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 400,
      }),
    );

    await expect(
      createClassroom({
        ...classroomInput,
        capacity: -10,
      }),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  // ==========================================
  // Редактирование аудитории
  // ==========================================

  it('FE-192: обновляет сведения об аудитории', async () => {
    const input: ClassroomInput = {
      ...classroomInput,
      name: 'Обновлённая аудитория',
      capacity: 40,
    };

    const updatedClassroom: AdminClassroom = {
      id: 1,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedClassroom),
        {
          status: 200,
        },
      ),
    );

    await expect(
      updateClassroom(1, input),
    ).resolves.toEqual(updatedClassroom);

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'PUT',
        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(input),
      },
    );
  });

  it('FE-193: деактивирует аудиторию', async () => {
    const input: ClassroomInput = {
      ...classroomInput,
      isActive: false,
    };

    const updatedClassroom: AdminClassroom = {
      id: 1,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedClassroom),
        {
          status: 200,
        },
      ),
    );

    await expect(
      updateClassroom(1, input),
    ).resolves.toEqual(updatedClassroom);

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'PUT',
        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(input),
      },
    );
  });

  it('FE-194: обрабатывает отсутствие редактируемой аудитории', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      updateClassroom(999, classroomInput),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('FE-195: обрабатывает конфликт при редактировании', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 409,
      }),
    );

    await expect(
      updateClassroom(1, classroomInput),
    ).rejects.toMatchObject({
      status: 409,
    });
  });

  // ==========================================
  // Удаление аудитории
  // ==========================================

  it('FE-196: удаляет аудиторию и обрабатывает ответ 204', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
      }),
    );

    await expect(
      deleteClassroom(1),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'DELETE',
        credentials: 'include',
      },
    );
  });

  it('FE-197: обрабатывает запрет удаления связанной аудитории', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 409,
      }),
    );

    await expect(
      deleteClassroom(1),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
    });
  });

  it('FE-198: обрабатывает отсутствие удаляемой аудитории', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      deleteClassroom(999),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  // ==========================================
  // Авторизация и обработка ошибок
  // ==========================================

  it('FE-199: обрабатывает истечение пользовательского сеанса', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 401,
      }),
    );

    await expect(
      fetchAdminClassrooms(),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    });
  });

  it('FE-200: обрабатывает запрет административной операции', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 403,
      }),
    );

    await expect(
      createClassroom(classroomInput),
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it('FE-201: обрабатывает внутреннюю ошибку сервера', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 500,
      }),
    );

    await expect(
      fetchAdminClassrooms(),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('FE-202: передаёт сетевую ошибку вызывающему компоненту', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    );

    await expect(
      fetchAdminClassrooms(),
    ).rejects.toThrow('Failed to fetch');
  });

  it('FE-203: корректно передаёт ошибку отмены запроса', async () => {
    const controller = new AbortController();

    controller.abort();

    fetchMock.mockRejectedValueOnce(
      new DOMException(
        'The operation was aborted',
        'AbortError',
      ),
    );

    await expect(
      fetchAdminClassrooms(controller.signal),
    ).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});