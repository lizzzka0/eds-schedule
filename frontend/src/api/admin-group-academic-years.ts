import { apiAuthenticatedRequest } from './client';
import type { AdminGroupAcademicYear, GroupAcademicYearInput } from '../types/admin-group-academic-year';

const endpoint = '/api/admin/group-academic-years';

export async function fetchAdminGroupAcademicYears(signal?: AbortSignal): Promise<AdminGroupAcademicYear[]> {
  const response = await apiAuthenticatedRequest(endpoint, { method: 'GET', signal });
  return (await response.json()) as AdminGroupAcademicYear[];
}

export async function fetchAdminGroupAcademicYear(id: number, signal?: AbortSignal): Promise<AdminGroupAcademicYear> {
  const response = await apiAuthenticatedRequest(`${endpoint}/${id}`, { method: 'GET', signal });
  return (await response.json()) as AdminGroupAcademicYear;
}

async function save(path: string, method: 'POST' | 'PUT', data: GroupAcademicYearInput): Promise<AdminGroupAcademicYear> {
  const response = await apiAuthenticatedRequest(path, {
    method, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ studyGroupId: data.studyGroupId, academicYearId: data.academicYearId, course: data.course }),
  });
  return (await response.json()) as AdminGroupAcademicYear;
}

export function createGroupAcademicYear(data: GroupAcademicYearInput): Promise<AdminGroupAcademicYear> {
  return save(endpoint, 'POST', data);
}

export function updateGroupAcademicYear(id: number, data: GroupAcademicYearInput): Promise<AdminGroupAcademicYear> {
  return save(`${endpoint}/${id}`, 'PUT', data);
}

export async function deleteGroupAcademicYear(id: number): Promise<void> {
  await apiAuthenticatedRequest(`${endpoint}/${id}`, { method: 'DELETE' });
}
