import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fetchAdminEducationalPrograms,
  fetchAdminEducationalProgram,
  createEducationalProgram,
  updateEducationalProgram,
  deleteEducationalProgram,
} from './admin-educational-programs';

import { ApiError } from './client';

import type {
  AdminEducationalProgram,
  EducationalProgramInput,
} from '../types/admin-educational-program';

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000';

const ENDPOINT = `${API_URL}/api/admin/educational-programs`;

const program: AdminEducationalProgram = {
  id: 1,
  name: 'Теология',
};

const programs: AdminEducationalProgram[] = [
  program,
  { id: 2, name: 'Подготовка служителей Церкви' },
];

const input: EducationalProgramInput = { name: program.name };
const updatedInput: EducationalProgramInput = { name: 'Новое название' };
const updatedProgram: AdminEducationalProgram = { id: 1, ...updatedInput };

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Административный API образовательных программ', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Получение списка

  it('FE-367: отправляет GET-запрос с учётными данными', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(programs));
    await fetchAdminEducationalPrograms();
    expect(fetchMock).toHaveBeenCalledWith(ENDPOINT, {
      method: 'GET', credentials: 'include', signal: undefined,
    });
  });

  it('FE-368: возвращает список образовательных программ', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(programs));
    await expect(fetchAdminEducationalPrograms()).resolves.toEqual(programs);
  });

  it('FE-369: возвращает пустой список', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await expect(fetchAdminEducationalPrograms()).resolves.toEqual([]);
  });

  it('FE-370: передаёт сигнал отмены запроса списка', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce(jsonResponse(programs));
    await fetchAdminEducationalPrograms(controller.signal);
    expect(fetchMock).toHaveBeenCalledWith(ENDPOINT, {
      method: 'GET', credentials: 'include', signal: controller.signal,
    });
  });

  // Получение по идентификатору

  it('FE-371: отправляет GET-запрос с идентификатором', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(program));
    await fetchAdminEducationalProgram(1);
    expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/1`, {
      method: 'GET', credentials: 'include', signal: undefined,
    });
  });

  it('FE-372: возвращает образовательную программу', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(program));
    await expect(fetchAdminEducationalProgram(1)).resolves.toEqual(program);
  });

  it('FE-373: передаёт сигнал отмены запроса по идентификатору', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce(jsonResponse(program));
    await fetchAdminEducationalProgram(1, controller.signal);
    expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/1`, {
      method: 'GET', credentials: 'include', signal: controller.signal,
    });
  });

  // Создание

  it('FE-374: отправляет POST-запрос с учётными данными', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(program, 201));
    await createEducationalProgram(input);
    expect(fetchMock).toHaveBeenCalledWith(ENDPOINT, expect.objectContaining({
      method: 'POST', credentials: 'include',
    }));
  });

  it('FE-375: передаёт заголовок Content-Type при создании', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(program, 201));
    await createEducationalProgram(input);
    expect(fetchMock).toHaveBeenCalledWith(ENDPOINT, expect.objectContaining({
      headers: { 'Content-Type': 'application/json' },
    }));
  });

  it('FE-376: передаёт данные создаваемой программы', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(program, 201));
    await createEducationalProgram(input);
    expect(fetchMock).toHaveBeenCalledWith(ENDPOINT, expect.objectContaining({
      body: JSON.stringify(input),
    }));
  });

  it('FE-377: возвращает созданную программу', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(program, 201));
    await expect(createEducationalProgram(input)).resolves.toEqual(program);
  });

  // Редактирование

  it('FE-378: отправляет PUT-запрос с идентификатором и учётными данными', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(updatedProgram));
    await updateEducationalProgram(1, updatedInput);
    expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/1`, expect.objectContaining({
      method: 'PUT', credentials: 'include',
    }));
  });

  it('FE-379: передаёт заголовок Content-Type при редактировании', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(updatedProgram));
    await updateEducationalProgram(1, updatedInput);
    expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/1`, expect.objectContaining({
      headers: { 'Content-Type': 'application/json' },
    }));
  });

  it('FE-380: передаёт изменённые данные программы', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(updatedProgram));
    await updateEducationalProgram(1, updatedInput);
    expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/1`, expect.objectContaining({
      body: JSON.stringify(updatedInput),
    }));
  });

  it('FE-381: возвращает обновлённую программу', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(updatedProgram));
    await expect(updateEducationalProgram(1, updatedInput)).resolves.toEqual(updatedProgram);
  });

  // Удаление

  it('FE-382: отправляет DELETE-запрос с идентификатором', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await deleteEducationalProgram(1);
    expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/1`, {
      method: 'DELETE', credentials: 'include',
    });
  });

  it('FE-383: успешно обрабатывает ответ 204 без тела', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deleteEducationalProgram(1)).resolves.toBeUndefined();
  });

  // Обработка HTTP-ошибок реальным клиентом

  it('FE-384: обрабатывает ответ 400 — некорректные данные', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 400 }));
    await expect(createEducationalProgram({ name: '' })).rejects.toMatchObject({
      name: 'ApiError', status: 400,
    });
  });

  it('FE-385: обрабатывает ответ 401 — пользователь не авторизован', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(fetchAdminEducationalPrograms()).rejects.toMatchObject({
      name: 'ApiError', status: 401,
    });
  });

  it('FE-386: обрабатывает ответ 403 — доступ запрещён', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(createEducationalProgram(input)).rejects.toMatchObject({
      name: 'ApiError', status: 403,
    });
  });

  it('FE-387: обрабатывает ответ 404 — программа не найдена', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(fetchAdminEducationalProgram(999)).rejects.toMatchObject({
      name: 'ApiError', status: 404,
    });
  });

  it('FE-388: обрабатывает ответ 409 — конфликт данных', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 409 }));
    await expect(deleteEducationalProgram(1)).rejects.toMatchObject({
      name: 'ApiError', status: 409,
    });
  });

  it('FE-389: обрабатывает ответ 500 — внутренняя ошибка сервера', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    const result = fetchAdminEducationalPrograms();
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ status: 500 });
  });

  it('FE-390: передаёт ошибку сетевого соединения', async () => {
    const error = new TypeError('Failed to fetch');
    fetchMock.mockRejectedValueOnce(error);
    await expect(fetchAdminEducationalPrograms()).rejects.toBe(error);
  });
});
