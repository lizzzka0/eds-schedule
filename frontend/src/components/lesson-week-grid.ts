import type { AdminEditableLesson } from '../types/admin-lesson';

export interface LessonSlot { start: string; end: string }
export type ScheduleView = 'group' | 'teacher' | 'classroom';
// Suggested shortcuts, not binding bell times. Actual saved intervals are retained.
export const suggestedSlots: readonly LessonSlot[] = [
  { start: '09:00', end: '10:30' }, { start: '10:45', end: '12:15' },
  { start: '12:30', end: '14:00' }, { start: '14:15', end: '15:45' },
  { start: '16:00', end: '17:30' },
];
export function lessonTime(value: string): string { return value.length === 5 ? value : value.slice(11, 16); }
export function plusDays(day: string, count: number): string {
  const d = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}
export function gridDays(start: string, end: string): string[] {
  const days: string[] = [];
  for (let day = start; day <= end && days.length < 7; day = plusDays(day, 1)) days.push(day);
  return days;
}
export function gridSlots(rows: readonly AdminEditableLesson[], shortcuts: readonly LessonSlot[] = suggestedSlots): LessonSlot[] {
  const slots = new Map<string, LessonSlot>();
  for (const slot of [...shortcuts, ...rows.map((row) => ({ start: lessonTime(row.startTime), end: lessonTime(row.endTime) }))]) slots.set(`${slot.start}/${slot.end}`, slot);
  return [...slots.values()].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}
export function filterLessons(rows: readonly AdminEditableLesson[], view: ScheduleView, resource: string): AdminEditableLesson[] {
  if (!resource || resource === 'all') return [...rows];
  return rows.filter((row) => String(view === 'group' ? row.groupAcademicYearId : view === 'teacher' ? row.teacherId : row.classroomId) === resource);
}
export function dayTitle(day: string): string {
  return new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}
