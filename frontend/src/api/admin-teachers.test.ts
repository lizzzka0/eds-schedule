import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fetchAdminTeachers,
  fetchAdminTeacher,
  createTeacher,
  updateTeacher,
  deleteTeacher,
} from './admin-teachers';

import { ApiError } from './client';

import type {
  AdminTeacher,
  TeacherInput,
} from '../types/admin-teacher';

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

const ENDPOINT =
  `${API_URL}/api/admin/teachers`;

// ==========================================
// Тестовые данные
// ==========================================

const teacher: AdminTeacher = {
  id: 1,
  lastName: 'Иванов',
  firstName: 'Александр',
  middleName: 'Сергеевич',
  title: 'Доцент',
  isActive: true,
};

const inactiveTeacher: AdminTeacher = {
  id: 2,
  lastName: 'Петров',
  firstName: 'Михаил',
  middleName: null,
  title: null,
  isActive: false,
};

const teacherInput: TeacherInput = {
  lastName: 'Иванов',
  firstName: 'Александр',
  middleName: 'Сергеевич',
  title: 'Доцент',
  isActive: true,
};

const fetchMock = vi.fn<typeof fetch>();

describe('Административный API преподавателей', () => {
  beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ==========================================
  // Получение списка преподавателей
  // ==========================================

  it('FE-298: получает активных и неактивных преподавателей', async () => {
    const teachers = [
      teacher,
      inactiveTeacher,
    ];

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(teachers),
        { status: 200 },
      ),
    );

    await expect(
      fetchAdminTeachers(),
    ).resolves.toEqual(teachers);

    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'GET',
        credentials: 'include',
        signal: undefined,
      },
    );
  });

  it('FE-299: корректно обрабатывает пустой справочник', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
      }),
    );

    await expect(
      fetchAdminTeachers(),
    ).resolves.toEqual([]);
  });

  it('FE-300: передаёт сигнал отмены при получении списка', async () => {
    const controller =
      new AbortController();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
      }),
    );

    await fetchAdminTeachers(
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
  // Получение отдельного преподавателя
  // ==========================================

  it('FE-301: получает преподавателя по идентификатору', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(teacher),
        { status: 200 },
      ),
    );

    await expect(
      fetchAdminTeacher(1),
    ).resolves.toEqual(teacher);

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'GET',
        credentials: 'include',
        signal: undefined,
      },
    );
  });

  it('FE-302: передаёт сигнал отмены при получении преподавателя', async () => {
    const controller =
      new AbortController();

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(teacher),
        { status: 200 },
      ),
    );

    await fetchAdminTeacher(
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

  it('FE-303: обрабатывает отсутствие преподавателя', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      fetchAdminTeacher(999),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
    });
  });

  // ==========================================
  // Создание преподавателя
  // ==========================================

  it('FE-304: создаёт преподавателя и передаёт корректное тело запроса', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(teacher),
        { status: 201 },
      ),
    );

    await expect(
      createTeacher(teacherInput),
    ).resolves.toEqual(teacher);

    expect(fetchMock).toHaveBeenCalledWith(
      ENDPOINT,
      {
        method: 'POST',
        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(teacherInput),
      },
    );
  });

  it('FE-305: создаёт преподавателя без отчества и титула', async () => {
    const input: TeacherInput = {
      lastName: 'Петров',
      firstName: 'Михаил',
      middleName: null,
      title: null,
      isActive: false,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(inactiveTeacher),
        { status: 201 },
      ),
    );

    await expect(
      createTeacher(input),
    ).resolves.toEqual(inactiveTeacher);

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

  it('FE-306: не блокирует создание преподавателей с одинаковыми ФИО', async () => {
    const secondTeacher: AdminTeacher = {
      ...teacher,
      id: 3,
    };

    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(teacher),
          { status: 201 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(secondTeacher),
          { status: 201 },
        ),
      );

    await expect(
      createTeacher(teacherInput),
    ).resolves.toEqual(teacher);

    await expect(
      createTeacher(teacherInput),
    ).resolves.toEqual(secondTeacher);

    expect(fetchMock)
      .toHaveBeenCalledTimes(2);
  });

  it('FE-307: обрабатывает некорректные данные преподавателя', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 400,
      }),
    );

    await expect(
      createTeacher({
        ...teacherInput,
        lastName: '',
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
    });
  });

  // ==========================================
  // Редактирование преподавателя
  // ==========================================

  it('FE-308: обновляет сведения о преподавателе', async () => {
    const input: TeacherInput = {
      ...teacherInput,
      firstName: 'Михаил',
      title: 'Профессор',
    };

    const updatedTeacher: AdminTeacher = {
      id: 1,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedTeacher),
        { status: 200 },
      ),
    );

    await expect(
      updateTeacher(1, input),
    ).resolves.toEqual(updatedTeacher);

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

  it('FE-309: деактивирует преподавателя', async () => {
    const input: TeacherInput = {
      ...teacherInput,
      isActive: false,
    };

    const updatedTeacher: AdminTeacher = {
      id: 1,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedTeacher),
        { status: 200 },
      ),
    );

    await expect(
      updateTeacher(1, input),
    ).resolves.toEqual(updatedTeacher);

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

  it('FE-310: повторно активирует преподавателя', async () => {
    const input: TeacherInput = {
      lastName: 'Петров',
      firstName: 'Михаил',
      middleName: null,
      title: null,
      isActive: true,
    };

    const updatedTeacher: AdminTeacher = {
      id: 2,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedTeacher),
        { status: 200 },
      ),
    );

    await expect(
      updateTeacher(2, input),
    ).resolves.toEqual(updatedTeacher);

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/2`,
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

  it('FE-311: очищает необязательные поля преподавателя', async () => {
    const input: TeacherInput = {
      ...teacherInput,
      middleName: null,
      title: null,
    };

    const updatedTeacher: AdminTeacher = {
      id: 1,
      ...input,
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify(updatedTeacher),
        { status: 200 },
      ),
    );

    await expect(
      updateTeacher(1, input),
    ).resolves.toEqual(updatedTeacher);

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

  it('FE-312: обрабатывает отсутствие редактируемого преподавателя', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      updateTeacher(
        999,
        teacherInput,
      ),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('FE-313: обрабатывает некорректные данные при редактировании', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 400,
      }),
    );

    await expect(
      updateTeacher(1, {
        ...teacherInput,
        firstName: '',
      }),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  // ==========================================
  // Удаление преподавателя
  // ==========================================

  it('FE-314: удаляет преподавателя и обрабатывает ответ 204', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
      }),
    );

    await expect(
      deleteTeacher(1),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      `${ENDPOINT}/1`,
      {
        method: 'DELETE',
        credentials: 'include',
      },
    );
  });

  it('FE-315: обрабатывает запрет удаления связанного преподавателя', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 409,
      }),
    );

    await expect(
      deleteTeacher(1),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
    });
  });

  it('FE-316: обрабатывает отсутствие удаляемого преподавателя', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 404,
      }),
    );

    await expect(
      deleteTeacher(999),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  // ==========================================
  // Авторизация и обработка ошибок
  // ==========================================

  it('FE-317: обрабатывает истечение пользовательского сеанса', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 401,
      }),
    );

    await expect(
      fetchAdminTeachers(),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    });
  });

  it('FE-318: обрабатывает запрет административной операции', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 403,
      }),
    );

    await expect(
      createTeacher(teacherInput),
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it('FE-319: обрабатывает внутреннюю ошибку сервера', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 500,
      }),
    );

    await expect(
      fetchAdminTeachers(),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('FE-320: передаёт сетевую ошибку вызывающему компоненту', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    );

    await expect(
      fetchAdminTeachers(),
    ).rejects.toThrow('Failed to fetch');
  });

  it('FE-321: корректно передаёт ошибку отмены запроса', async () => {
    const controller =
      new AbortController();

    controller.abort();

    fetchMock.mockRejectedValueOnce(
      new DOMException(
        'The operation was aborted',
        'AbortError',
      ),
    );

    await expect(
      fetchAdminTeachers(
        controller.signal,
      ),
    ).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});