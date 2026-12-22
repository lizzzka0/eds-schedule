import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAdminSchedules, fetchAdminSchedule, createAdminSchedule, publishAdminSchedule, copyAdminSchedule, removeAdminDraft, clearAdminPastWeek } from './admin-schedules';
const base = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const row = { id: 3, academicWeekId: 2, version: 1, status: 'DRAFT' };
const mock = vi.fn<typeof fetch>();
function response(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status }); }
describe('API редактора расписания', () => {
  beforeEach(() => { mock.mockReset(); vi.stubGlobal('fetch', mock); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('FE-553: получает список версий указанной недели', async () => { mock.mockResolvedValue(response([row])); await expect(fetchAdminSchedules(2)).resolves.toEqual([row]); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules?academicWeekId=2`, { method: 'GET', credentials: 'include', signal: undefined }); });

  it('FE-554: передаёт сигнал отмены для списка', async () => { const controller = new AbortController(); mock.mockResolvedValue(response([])); await fetchAdminSchedules(2, controller.signal); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules?academicWeekId=2`, { method: 'GET', credentials: 'include', signal: controller.signal }); });

  it('FE-555: получает детальную версию с занятиями', async () => { const controller = new AbortController(); const detail = { ...row, lessons: [] }; mock.mockResolvedValue(response(detail)); await expect(fetchAdminSchedule(3, controller.signal)).resolves.toEqual(detail); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules/3`, { method: 'GET', credentials: 'include', signal: controller.signal }); });

  it('FE-556: создаёт черновик без номера версии и автора в теле', async () => { mock.mockResolvedValue(response(row, 201)); await expect(createAdminSchedule(2)).resolves.toEqual(row); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ academicWeekId: 2 }) }); });

  it('FE-557: передаёт конфликт версий', async () => { mock.mockResolvedValue(response({}, 409)); await expect(createAdminSchedule(2)).rejects.toMatchObject({ status: 409 }); });

  it('FE-558: передаёт отсутствие авторизации', async () => { mock.mockResolvedValue(response({}, 401)); await expect(fetchAdminSchedules(2)).rejects.toMatchObject({ status: 401 }); });

  it('FE-661: публикует версию с авторизацией и без пользовательского авторства', async () => {
    const result = { ...row, status: 'PUBLISHED' }; mock.mockResolvedValue(response(result, 201));
    await expect(publishAdminSchedule(3)).resolves.toEqual(result);
    expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules/3/publish`, { method: 'POST', credentials: 'include' });
  });
  it('FE-559: передаёт ошибку сети', async () => { const cause = new Error('offline'); mock.mockRejectedValue(cause); await expect(fetchAdminSchedule(3)).rejects.toBe(cause); });
  it('FE-662: копирует между неделями авторизованным запросом', async () => {
    mock.mockResolvedValue(response(row, 201)); await expect(copyAdminSchedule(1, 2)).resolves.toEqual(row);
    expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules/copy/1/2`, { method: 'POST', credentials: 'include' });
  });

  it('FE-686: сохраняет причину отказа копирования из ответа 409', async () => {
    const reason = 'В исходном расписании есть неактивные или некорректные справочные данные';
    mock.mockResolvedValue(response({ message: reason, statusCode: 409 }, 409));
    await expect(copyAdminSchedule(1, 2)).rejects.toMatchObject({ status: 409, message: 'Ошибка выполнения запроса: HTTP 409', conflictReason: reason });
  });
  it('FE-687: сохраняет общую ошибку при отсутствующей или повреждённой причине', async () => {
    mock.mockResolvedValueOnce(new Response('not json', { status: 409 }));
    mock.mockResolvedValueOnce(response({ message: ['не строка'] }, 409));
    await expect(copyAdminSchedule(1, 2)).rejects.toMatchObject({ status: 409, conflictReason: undefined });
    await expect(copyAdminSchedule(1, 2)).rejects.toMatchObject({ status: 409, conflictReason: undefined });
  });
  it('FE-688: не передаёт детали ответа при ошибке 500', async () => {
    mock.mockResolvedValue(response({ message: 'internal detail' }, 500));
    await expect(publishAdminSchedule(3)).rejects.toMatchObject({ status: 500, message: 'Ошибка выполнения запроса: HTTP 500', conflictReason: undefined });
  });
  it('FE-667: удаляет выбранный черновик авторизованным запросом', async () => {
    mock.mockResolvedValue(new Response(null, { status: 204 })); await expect(removeAdminDraft(3)).resolves.toBeUndefined();
    expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules/3`, { method: 'DELETE', credentials: 'include' });
  });
  it('FE-668: очищает прошлую неделю авторизованным запросом', async () => {
    mock.mockResolvedValue(new Response(null, { status: 204 })); await expect(clearAdminPastWeek(2)).resolves.toBeUndefined();
    expect(mock).toHaveBeenCalledWith(`${base}/api/admin/schedules/week/2`, { method: 'DELETE', credentials: 'include' });
  });
});
