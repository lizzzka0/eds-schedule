import type { AdminEditableLesson } from '../types/admin-lesson';
import { lessonTime, suggestedSlots } from './lesson-week-grid';
import type { LessonSlot } from './lesson-week-grid';

export const GRID_KEY = 'eds-schedule.grid-slots.v1';
export const LIMIT_KEY = 'eds-schedule.weekly-hours.v1';
export const ACADEMIC_MINUTES = 45;
export type WeeklyLimits = Record<string, number>;

function clockMinutes(value: string): number | null {
  const text = lessonTime(value);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) return null;
  return Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));
}
export function durationMinutes(start: string, end: string): number {
  const a = clockMinutes(start); const b = clockMinutes(end);
  return a === null || b === null || b <= a ? 0 : b - a;
}
export function formatAcademicHours(minutes: number): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(minutes / ACADEMIC_MINUTES);
}
export function totalMinutes(rows: readonly AdminEditableLesson[]): number {
  return rows.reduce((sum, row) => sum + durationMinutes(row.startTime, row.endTime), 0);
}
export function disciplineMinutes(rows: readonly AdminEditableLesson[]): Map<number, number> {
  const totals = new Map<number, number>();
  for (const row of rows) totals.set(row.disciplineId, (totals.get(row.disciplineId) ?? 0) + durationMinutes(row.startTime, row.endTime));
  return totals;
}
export function limitKey(group: string | number, discipline: string | number): string { return `${group}:${discipline}`; }
export function projectedMinutes(rows: readonly AdminEditableLesson[], group: string, discipline: string, id: number | null, start: string, end: string): number {
  return totalMinutes(rows.filter((row) => String(row.groupAcademicYearId) === group && String(row.disciplineId) === discipline && row.id !== id)) + durationMinutes(start, end);
}
export function validSlots(slots: readonly LessonSlot[]): boolean {
  if (slots.length < 1 || slots.length > 24) return false;
  const keys = new Set<string>();
  for (const slot of slots) {
    const key = `${slot.start}/${slot.end}`;
    if (slot.start.length !== 5 || slot.end.length !== 5 || durationMinutes(slot.start, slot.end) <= 0 || keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}
export function copyDefaultSlots(): LessonSlot[] { return suggestedSlots.map((slot) => ({ ...slot })); }
function isSlot(value: unknown): value is LessonSlot {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return typeof item.start === 'string' && typeof item.end === 'string';
}
export function readGridSlots(): LessonSlot[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(GRID_KEY) ?? 'null');
    if (Array.isArray(raw) && raw.every(isSlot) && validSlots(raw)) return raw.map((slot) => ({ start: slot.start, end: slot.end }));
  } catch { /* local storage can be unavailable; use defaults */ }
  return copyDefaultSlots();
}
export function parseLimit(value: string): number | undefined {
  if (!/^\d{1,3}$/.test(value)) return undefined;
  return Number(value);
}
export function readWeeklyLimits(): WeeklyLimits {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(LIMIT_KEY) ?? '{}');
    if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
      const result: WeeklyLimits = {};
      for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        if (/^[1-9]\d*:[1-9]\d*$/.test(key) && typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 999) result[key] = value;
      }
      return result;
    }
  } catch { /* limits are optional and local */ }
  return {};
}
export function writeEditorSetting(key: string, data: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(data)); return true; }
  catch { return false; }
}
