import { apiAuthenticatedRequest } from './client';
import type { AdminEditableLesson, AdminLessonContext, AdminLessonInput } from '../types/admin-lesson';
const endpoint = (scheduleId: number) => `/api/admin/schedules/${scheduleId}/lessons`;
export async function fetchAdminLessonContext(scheduleId: number, signal?: AbortSignal): Promise<AdminLessonContext> {
  const response = await apiAuthenticatedRequest(endpoint(scheduleId), { method: 'GET', signal });
  return (await response.json()) as AdminLessonContext;
}
async function save(path: string, method: 'POST' | 'PUT', data: AdminLessonInput): Promise<AdminEditableLesson> {
  const response = await apiAuthenticatedRequest(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return (await response.json()) as AdminEditableLesson;
}
export function createAdminLesson(scheduleId: number, data: AdminLessonInput): Promise<AdminEditableLesson> { return save(endpoint(scheduleId), 'POST', data); }
export function updateAdminLesson(scheduleId: number, lessonId: number, data: AdminLessonInput): Promise<AdminEditableLesson> { return save(`${endpoint(scheduleId)}/${lessonId}`, 'PUT', data); }
export async function deleteAdminLesson(scheduleId: number, lessonId: number): Promise<void> { await apiAuthenticatedRequest(`${endpoint(scheduleId)}/${lessonId}`, { method: 'DELETE' }); }
