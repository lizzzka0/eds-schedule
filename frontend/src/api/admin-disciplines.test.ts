import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fetchAdminDisciplines,
  fetchAdminDiscipline,
  createDiscipline,
  updateDiscipline,
  deleteDiscipline,
} from './admin-disciplines';

import { ApiError } from './client';

import type {
  AdminDiscipline,
  DisciplineInput,
} from '../types/admin-discipline';

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

const ENDPOINT =
  `${API_URL}/api/admin/disciplines`;

// ==========================================
// Тестовые данные
// ==========================================

const discipline: AdminDiscipline = {
  id: 1,
  name: 'Догматическое богословие',
  shortName: 'ДБ',
  isActive: true,
};

const inactiveDiscipline: AdminDiscipline = {
  id: 2,
  name: 'История Церкви',
  shortName: null,
  isActive: false,
};

const disciplineInput: DisciplineInput = {
  name: 'Догматическое богословие',
  shortName: 'ДБ',
  isActive: true,
};

const fetchMock = vi.fn<typeof fetch>();

describe('Административный API дисциплин', () => {
  beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ==========================================
  // Получение списка дисциплин
  // ==========================================

  it('FE-237: получает активные и неактивные дисциплины', async () => {
    const disciplines = [
      discipline,
      inactiveDiscipline,
    ];

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(disciplines),
        { status: 200 },
      ),
    );

    await expect(
      fetchAdminDisciplines(),
    ).resolves.toEqual(disciplines);

    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'GET',
        credentials: 'include',
        signal: undefined,
      },
    );
  });

  it('FE-238: корректно обрабатывает пустой справочник', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
      }),
    );

    await expect(
      fetchAdminDisciplines(),
    ).resolves.toEqual([]);
  });

  it('FE-239: передаёт сигнал отмены при получении списка', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
      }),
    );

    await fetchAdminDisciplines(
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
  // Получение отдельной дисциплины
  // ==========================================

  it('FE-240: получает дисциплину по идентификатору', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(discipline),
        { status: 200 },
      ),
    );

    await expect(
      fetchAdminDiscipline(1),
    ).resolves.toEqual(discipline);

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'GET',
        credentials: 'include',
        signal: undefined,
      },
    );
  });

  it('FE-241: передаёт сигнал отмены при получении дисциплины', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(discipline),
        { status: 200 },
      ),
    );

    await fetchAdminDiscipline(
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

  it('FE-242: обрабатывает отсутствие дисциплины', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      fetchAdminDiscipline(999),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
    });
  });

  // ==========================================
  // Создание дисциплины
  // ==========================================

  it('FE-243: создаёт дисциплину и передаёт корректное тело запроса', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(discipline),
        { status: 201 },
      ),
    );

    await expect(
      createDiscipline(disciplineInput),
    ).resolves.toEqual(discipline);

    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'POST',
        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(disciplineInput),
      },
    );
  });

  it('FE-244: создаёт дисциплину без сокращённого наименования', async () => {
    const input: DisciplineInput = {
      name: 'История Церкви',
      shortName: null,
      isActive: false,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(inactiveDiscipline),
        { status: 201 },
      ),
    );

    await expect(
      createDiscipline(input),
    ).resolves.toEqual(inactiveDiscipline);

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

  it('FE-245: обрабатывает дублирование наименования дисциплины', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 409,
      }),
    );

    await expect(
      createDiscipline(disciplineInput),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
    });
  });

  it('FE-246: обрабатывает некорректные данные дисциплины', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 400,
      }),
    );

    await expect(
      createDiscipline({
        ...disciplineInput,
        name: '',
      }),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  // ==========================================
  // Редактирование дисциплины
  // ==========================================

  it('FE-247: обновляет сведения о дисциплине', async () => {
    const input: DisciplineInput = {
      ...disciplineInput,
      name: 'Обновлённая дисциплина',
      shortName: 'ОД',
    };

    const updatedDiscipline: AdminDiscipline = {
      id: 1,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedDiscipline),
        { status: 200 },
      ),
    );

    await expect(
      updateDiscipline(1, input),
    ).resolves.toEqual(updatedDiscipline);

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

  it('FE-248: деактивирует дисциплину', async () => {
    const input: DisciplineInput = {
      ...disciplineInput,
      isActive: false,
    };

    const updatedDiscipline: AdminDiscipline = {
      id: 1,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedDiscipline),
        { status: 200 },
      ),
    );

    await expect(
      updateDiscipline(1, input),
    ).resolves.toEqual(updatedDiscipline);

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

  it('FE-249: обрабатывает отсутствие редактируемой дисциплины', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      updateDiscipline(
        999,
        disciplineInput,
      ),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('FE-250: обрабатывает конфликт при редактировании', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 409,
      }),
    );

    await expect(
      updateDiscipline(
        1,
        disciplineInput,
      ),
    ).rejects.toMatchObject({
      status: 409,
    });
  });

  // ==========================================
  // Удаление дисциплины
  // ==========================================

  it('FE-251: удаляет дисциплину и обрабатывает ответ 204', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
      }),
    );

    await expect(
      deleteDiscipline(1),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'DELETE',
        credentials: 'include',
      },
    );
  });

  it('FE-252: обрабатывает запрет удаления связанной дисциплины', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 409,
      }),
    );

    await expect(
      deleteDiscipline(1),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
    });
  });

  it('FE-253: обрабатывает отсутствие удаляемой дисциплины', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      deleteDiscipline(999),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  // ==========================================
  // Авторизация и обработка ошибок
  // ==========================================

  it('FE-254: обрабатывает истечение пользовательского сеанса', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 401,
      }),
    );

    await expect(
      fetchAdminDisciplines(),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    });
  });

  it('FE-255: обрабатывает запрет административной операции', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 403,
      }),
    );

    await expect(
      createDiscipline(disciplineInput),
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it('FE-256: обрабатывает внутреннюю ошибку сервера', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 500,
      }),
    );

    await expect(
      fetchAdminDisciplines(),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('FE-257: передаёт сетевую ошибку вызывающему компоненту', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    );

    await expect(
      fetchAdminDisciplines(),
    ).rejects.toThrow('Failed to fetch');
  });

  it('FE-258: корректно передаёт ошибку отмены запроса', async () => {
    const controller = new AbortController();

    controller.abort();

    fetchMock.mockRejectedValueOnce(
      new DOMException(
        'The operation was aborted',
        'AbortError',
      ),
    );

    await expect(
      fetchAdminDisciplines(
        controller.signal,
      ),
    ).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});