import { apiAuthenticatedRequest } from './client';
import type { AcademicYearInput, SemesterInput, AcademicWeekInput, AdminAcademicYear, AdminSemester, AdminAcademicWeek } from '../types/admin-academic-period';

// PostgreSQL DATE сериализуется Prisma в ISO UTC; интерфейс работает только с датой.
function normalize<T extends { startDate: string; endDate: string }>(row: T): T {
  return { ...row, startDate: row.startDate.slice(0, 10), endDate: row.endDate.slice(0, 10) };
}

async function getList<T extends { startDate: string; endDate: string }>(path: string, signal?: AbortSignal): Promise<T[]> {
  const response = await apiAuthenticatedRequest(path, { method: 'GET', signal });
  return ((await response.json()) as T[]).map(normalize);
}
async function getOne<T extends { startDate: string; endDate: string }>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await apiAuthenticatedRequest(path, { method: 'GET', signal });
  return normalize((await response.json()) as T);
}
async function save<T extends { startDate: string; endDate: string }>(path: string, method: 'POST' | 'PUT', data: object): Promise<T> {
  const response = await apiAuthenticatedRequest(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return normalize((await response.json()) as T);
}
async function remove(path: string): Promise<void> { await apiAuthenticatedRequest(path, { method: 'DELETE' }); }

const YEARS = '/api/admin/academic-years';
export function fetchAdminYears(signal?: AbortSignal): Promise<AdminAcademicYear[]> { return getList<AdminAcademicYear>(YEARS, signal); }
export function fetchAdminYear(id: number, signal?: AbortSignal): Promise<AdminAcademicYear> { return getOne<AdminAcademicYear>(`${YEARS}/${id}`, signal); }
export function createYear(data: AcademicYearInput): Promise<AdminAcademicYear> { return save<AdminAcademicYear>(YEARS, 'POST', data); }
export function updateYear(id: number, data: AcademicYearInput): Promise<AdminAcademicYear> { return save<AdminAcademicYear>(`${YEARS}/${id}`, 'PUT', data); }
export function deleteYear(id: number): Promise<void> { return remove(`${YEARS}/${id}`); }

const SEMESTERS = '/api/admin/semesters';
export function fetchAdminSemesters(signal?: AbortSignal): Promise<AdminSemester[]> { return getList<AdminSemester>(SEMESTERS, signal); }
export function fetchAdminSemester(id: number, signal?: AbortSignal): Promise<AdminSemester> { return getOne<AdminSemester>(`${SEMESTERS}/${id}`, signal); }
export function createSemester(data: SemesterInput): Promise<AdminSemester> { return save<AdminSemester>(SEMESTERS, 'POST', data); }
export function updateSemester(id: number, data: SemesterInput): Promise<AdminSemester> { return save<AdminSemester>(`${SEMESTERS}/${id}`, 'PUT', data); }
export function deleteSemester(id: number): Promise<void> { return remove(`${SEMESTERS}/${id}`); }

const WEEKS = '/api/admin/academic-weeks';
export function fetchAdminWeeks(signal?: AbortSignal): Promise<AdminAcademicWeek[]> { return getList<AdminAcademicWeek>(WEEKS, signal); }
export function fetchAdminWeek(id: number, signal?: AbortSignal): Promise<AdminAcademicWeek> { return getOne<AdminAcademicWeek>(`${WEEKS}/${id}`, signal); }
export function createWeek(data: AcademicWeekInput): Promise<AdminAcademicWeek> { return save<AdminAcademicWeek>(WEEKS, 'POST', data); }
export function updateWeek(id: number, data: AcademicWeekInput): Promise<AdminAcademicWeek> { return save<AdminAcademicWeek>(`${WEEKS}/${id}`, 'PUT', data); }
export function deleteWeek(id: number): Promise<void> { return remove(`${WEEKS}/${id}`); }
