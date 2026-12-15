import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAdminGroupAcademicYears, fetchAdminGroupAcademicYear, createGroupAcademicYear, updateGroupAcademicYear, deleteGroupAcademicYear } from './admin-group-academic-years';
import { ApiError } from './client';
const endpoint = `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/admin/group-academic-years`;
const data = { studyGroupId: 1, academicYearId: 2, course: 3 };
const row = { id: 4, ...data };
const mock = vi.fn<typeof fetch>();
function response(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status }); }
describe('API групп по учебным годам', () => {
  beforeEach(() => { mock.mockReset(); vi.stubGlobal('fetch', mock); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('FE-525: получает список с авторизацией', async () => {
    mock.mockResolvedValue(response([row])); await expect(fetchAdminGroupAcademicYears()).resolves.toEqual([row]); expect(mock).toHaveBeenCalledWith(endpoint, { method: 'GET', credentials: 'include', signal: undefined });
  });

  it('FE-526: передаёт сигнал отмены списка', async () => {
    const signal = new AbortController().signal; mock.mockResolvedValue(response([])); await fetchAdminGroupAcademicYears(signal); expect(mock).toHaveBeenCalledWith(endpoint, { method: 'GET', credentials: 'include', signal });
  });

  it('FE-527: получает отдельную запись', async () => {
    const signal = new AbortController().signal; mock.mockResolvedValue(response(row)); await expect(fetchAdminGroupAcademicYear(4, signal)).resolves.toEqual(row); expect(mock).toHaveBeenCalledWith(`${endpoint}/4`, { method: 'GET', credentials: 'include', signal });
  });

  it('FE-528: отправляет POST с корректными полями', async () => {
    mock.mockResolvedValue(response(row, 201)); await expect(createGroupAcademicYear(data)).resolves.toEqual(row); expect(mock).toHaveBeenCalledWith(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(data) });
  });

  it('FE-529: отправляет PUT с идентификатором', async () => {
    mock.mockResolvedValue(response(row)); await expect(updateGroupAcademicYear(4, data)).resolves.toEqual(row); expect(mock).toHaveBeenCalledWith(`${endpoint}/4`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(data) });
  });

  it('FE-530: отправляет DELETE и обрабатывает 204', async () => {
    mock.mockResolvedValue(new Response(null, { status: 204 })); await expect(deleteGroupAcademicYear(4)).resolves.toBeUndefined(); expect(mock).toHaveBeenCalledWith(`${endpoint}/4`, { method: 'DELETE', credentials: 'include' });
  });

  it('FE-531: обрабатывает 401 и 403', async () => {
    for (const status of [401, 403]) { mock.mockResolvedValue(response({}, status)); await expect(fetchAdminGroupAcademicYears()).rejects.toMatchObject({ status }); }
  });

  it('FE-532: обрабатывает 400, 404 и 409', async () => {
    for (const status of [400, 404, 409]) { mock.mockResolvedValue(response({}, status)); await expect(createGroupAcademicYear(data)).rejects.toBeInstanceOf(ApiError); await expect(createGroupAcademicYear(data)).rejects.toMatchObject({ status }); }
  });

  it('FE-533: передаёт сетевую ошибку', async () => {
    const error = new TypeError('Failed to fetch'); mock.mockRejectedValue(error); await expect(fetchAdminGroupAcademicYears()).rejects.toBe(error);
  });
});
