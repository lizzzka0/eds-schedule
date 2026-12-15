import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAdminYears, fetchAdminYear, createYear, updateYear, deleteYear, fetchAdminSemesters, fetchAdminSemester, createSemester, updateSemester, deleteSemester, fetchAdminWeeks, fetchAdminWeek, createWeek, updateWeek, deleteWeek } from './admin-academic-periods';
const base = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const year = { name: '2027/2028', startDate: '2027-09-01', endDate: '2028-08-31' };
const semester = { academicYearId: 1, number: 1, startDate: '2027-09-01', endDate: '2028-01-31' };
const week = { semesterId: 2, number: 1, startDate: '2027-09-01', endDate: '2027-09-07' };
const mock = vi.fn<typeof fetch>();
function response(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status }); }
function iso<T extends { startDate: string; endDate: string }>(data: T) { return { ...data, startDate: `${data.startDate}T00:00:00.000Z`, endDate: `${data.endDate}T00:00:00.000Z` }; }
describe('API учебных периодов', () => {
  beforeEach(() => { mock.mockReset(); vi.stubGlobal('fetch', mock); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('FE-477: получает список academic-years и нормализует даты', async () => {
    mock.mockResolvedValue(response([iso({ id: 1, ...year })])); await expect(fetchAdminYears()).resolves.toEqual([{ id: 1, ...year }]); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-years`, { method: "GET", credentials: "include", signal: undefined });
  });

  it('FE-478: получает запись academic-years с сигналом отмены', async () => {
    const controller = new AbortController(); mock.mockResolvedValue(response(iso({ id: 1, ...year }))); await expect(fetchAdminYear(1, controller.signal)).resolves.toEqual({ id: 1, ...year }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-years/1`, { method: "GET", credentials: "include", signal: controller.signal });
  });

  it('FE-479: создаёт запись academic-years', async () => {
    mock.mockResolvedValue(response(iso({ id: 1, ...year }), 201)); await expect(createYear(year)).resolves.toEqual({ id: 1, ...year }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-years`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(year) });
  });

  it('FE-480: редактирует запись academic-years', async () => {
    mock.mockResolvedValue(response(iso({ id: 1, ...year }))); await expect(updateYear(1, year)).resolves.toEqual({ id: 1, ...year }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-years/1`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(year) });
  });

  it('FE-481: удаляет запись academic-years', async () => {
    mock.mockResolvedValue(new Response(null, { status: 204 })); await expect(deleteYear(1)).resolves.toBeUndefined(); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-years/1`, { method: "DELETE", credentials: "include" });
  });

  it('FE-482: получает список semesters и нормализует даты', async () => {
    mock.mockResolvedValue(response([iso({ id: 1, ...semester })])); await expect(fetchAdminSemesters()).resolves.toEqual([{ id: 1, ...semester }]); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/semesters`, { method: "GET", credentials: "include", signal: undefined });
  });

  it('FE-483: получает запись semesters с сигналом отмены', async () => {
    const controller = new AbortController(); mock.mockResolvedValue(response(iso({ id: 1, ...semester }))); await expect(fetchAdminSemester(1, controller.signal)).resolves.toEqual({ id: 1, ...semester }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/semesters/1`, { method: "GET", credentials: "include", signal: controller.signal });
  });

  it('FE-484: создаёт запись semesters', async () => {
    mock.mockResolvedValue(response(iso({ id: 1, ...semester }), 201)); await expect(createSemester(semester)).resolves.toEqual({ id: 1, ...semester }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/semesters`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(semester) });
  });

  it('FE-485: редактирует запись semesters', async () => {
    mock.mockResolvedValue(response(iso({ id: 1, ...semester }))); await expect(updateSemester(1, semester)).resolves.toEqual({ id: 1, ...semester }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/semesters/1`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(semester) });
  });

  it('FE-486: удаляет запись semesters', async () => {
    mock.mockResolvedValue(new Response(null, { status: 204 })); await expect(deleteSemester(1)).resolves.toBeUndefined(); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/semesters/1`, { method: "DELETE", credentials: "include" });
  });

  it('FE-487: получает список academic-weeks и нормализует даты', async () => {
    mock.mockResolvedValue(response([iso({ id: 1, ...week })])); await expect(fetchAdminWeeks()).resolves.toEqual([{ id: 1, ...week }]); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-weeks`, { method: "GET", credentials: "include", signal: undefined });
  });

  it('FE-488: получает запись academic-weeks с сигналом отмены', async () => {
    const controller = new AbortController(); mock.mockResolvedValue(response(iso({ id: 1, ...week }))); await expect(fetchAdminWeek(1, controller.signal)).resolves.toEqual({ id: 1, ...week }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-weeks/1`, { method: "GET", credentials: "include", signal: controller.signal });
  });

  it('FE-489: создаёт запись academic-weeks', async () => {
    mock.mockResolvedValue(response(iso({ id: 1, ...week }), 201)); await expect(createWeek(week)).resolves.toEqual({ id: 1, ...week }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-weeks`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(week) });
  });

  it('FE-490: редактирует запись academic-weeks', async () => {
    mock.mockResolvedValue(response(iso({ id: 1, ...week }))); await expect(updateWeek(1, week)).resolves.toEqual({ id: 1, ...week }); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-weeks/1`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(week) });
  });

  it('FE-491: удаляет запись academic-weeks', async () => {
    mock.mockResolvedValue(new Response(null, { status: 204 })); await expect(deleteWeek(1)).resolves.toBeUndefined(); expect(mock).toHaveBeenCalledWith(`${base}/api/admin/academic-weeks/1`, { method: "DELETE", credentials: "include" });
  });

  it('FE-492: обрабатывает HTTP 409', async () => {
    mock.mockResolvedValue(new Response(null, { status: 409 })); await expect(createWeek(week)).rejects.toMatchObject({ status: 409 });
  });

  it('FE-493: обрабатывает истечение сеанса', async () => {
    mock.mockResolvedValue(new Response(null, { status: 401 })); await expect(fetchAdminYears()).rejects.toMatchObject({ status: 401 });
  });

  it('FE-494: передаёт сетевую ошибку', async () => {
    const error = new TypeError('Failed to fetch'); mock.mockRejectedValue(error); await expect(fetchAdminSemesters()).rejects.toBe(error);
  });

  it('FE-495: возвращает пустой список', async () => {
    mock.mockResolvedValue(response([])); await expect(fetchAdminWeeks()).resolves.toEqual([]);
  });

});
