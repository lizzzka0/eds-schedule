import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAdminLessonContext, createAdminLesson, updateAdminLesson, deleteAdminLesson } from './admin-lessons';
import type { AdminLessonInput } from '../types/admin-lesson';
const endpoint = `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/admin/schedules/7/lessons`;
const input: AdminLessonInput = { groupAcademicYearId: 1, subgroupId: null, teacherId: 2, disciplineId: 3, classroomId: null, lessonDate: '2027-09-01', startTime: '09:00', endTime: '10:30', lessonType: 'LECTURE' };
const mock = vi.fn<typeof fetch>();
function response(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status }); }
describe('API управления занятиями', () => {
  beforeEach(() => { mock.mockReset(); vi.stubGlobal('fetch', mock); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('FE-578: получает контекст с cookie', async () => { mock.mockResolvedValue(response({ scheduleId: 7, lessons: [] })); await expect(fetchAdminLessonContext(7)).resolves.toEqual({ scheduleId: 7, lessons: [] }); expect(mock).toHaveBeenCalledWith(endpoint, { method: 'GET', signal: undefined, credentials: 'include' }); });
  it('FE-579: передаёт сигнал отмены', async () => { const signal = new AbortController().signal; mock.mockResolvedValue(response({})); await fetchAdminLessonContext(7, signal); expect(mock).toHaveBeenCalledWith(endpoint, { method: 'GET', signal, credentials: 'include' }); });
  it('FE-580: создаёт занятие', async () => { const row = { ...input, id: 9, scheduleId: 7 }; mock.mockResolvedValue(response(row, 201)); await expect(createAdminLesson(7, input)).resolves.toEqual(row); expect(mock).toHaveBeenCalledWith(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), credentials: 'include' }); });
  it('FE-581: изменяет занятие конкретной версии', async () => { mock.mockResolvedValue(response({ id: 9 })); await updateAdminLesson(7, 9, input); expect(mock).toHaveBeenCalledWith(`${endpoint}/9`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), credentials: 'include' }); });
  it('FE-582: удаляет занятие', async () => { mock.mockResolvedValue(new Response(null, { status: 204 })); await expect(deleteAdminLesson(7, 9)).resolves.toBeUndefined(); expect(mock).toHaveBeenCalledWith(`${endpoint}/9`, { method: 'DELETE', credentials: 'include' }); });
  it('FE-583: сохраняет HTTP-статус ошибки', async () => { mock.mockResolvedValue(response({}, 409)); await expect(createAdminLesson(7, input)).rejects.toMatchObject({ status: 409 }); });
});
