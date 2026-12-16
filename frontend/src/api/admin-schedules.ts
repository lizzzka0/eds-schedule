import { apiAuthenticatedRequest } from './client';
import type { AdminScheduleSummary, AdminScheduleDetail } from '../types/admin-schedule';

const endpoint = '/api/admin/schedules';

export async function publishAdminSchedule(id: number): Promise<AdminScheduleSummary> {
  const response = await apiAuthenticatedRequest(`${endpoint}/${id}/publish`, { method: 'POST' });
  return (await response.json()) as AdminScheduleSummary;
}

export async function fetchAdminSchedules(academicWeekId: number, signal?: AbortSignal): Promise<AdminScheduleSummary[]> {
  const response = await apiAuthenticatedRequest(`${endpoint}?academicWeekId=${academicWeekId}`, { method: 'GET', signal });
  return (await response.json()) as AdminScheduleSummary[];
}

export async function fetchAdminSchedule(id: number, signal?: AbortSignal): Promise<AdminScheduleDetail> {
  const response = await apiAuthenticatedRequest(`${endpoint}/${id}`, { method: 'GET', signal });
  return (await response.json()) as AdminScheduleDetail;
}

export async function createAdminSchedule(academicWeekId: number): Promise<AdminScheduleSummary> {
  const response = await apiAuthenticatedRequest(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ academicWeekId }) });
  return (await response.json()) as AdminScheduleSummary;
}

export async function copyAdminSchedule(sourceWeekId: number, targetWeekId: number): Promise<AdminScheduleSummary> {
  const response = await apiAuthenticatedRequest(`${endpoint}/copy/${sourceWeekId}/${targetWeekId}`, { method: 'POST' });
  return (await response.json()) as AdminScheduleSummary;
}

export async function removeAdminDraft(id: number): Promise<void> {
  await apiAuthenticatedRequest(`${endpoint}/${id}`, { method: 'DELETE' });
}

export async function clearAdminPastWeek(academicWeekId: number): Promise<void> {
  await apiAuthenticatedRequest(`${endpoint}/week/${academicWeekId}`, { method: 'DELETE' });
}
