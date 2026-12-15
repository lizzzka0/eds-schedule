import { beforeEach, describe, expect, it } from 'vitest';
import type { AdminEditableLesson } from '../types/admin-lesson';
import { gridSlots } from './lesson-week-grid';
import { GRID_KEY, LIMIT_KEY, copyDefaultSlots, disciplineMinutes, durationMinutes, formatAcademicHours, limitKey, parseLimit, projectedMinutes, readGridSlots, readWeeklyLimits, totalMinutes, validSlots, writeEditorSetting } from './lesson-editor-settings';
const row: AdminEditableLesson = { id: 1, scheduleId: 2, groupAcademicYearId: 3, subgroupId: null, teacherId: 4, disciplineId: 5, classroomId: 6, lessonDate: '2027-09-01', startTime: '1970-01-01T08:15:00Z', endTime: '1970-01-01T09:45:00Z', lessonType: 'LECTURE' };
describe('Учебная нагрузка и интервалы', () => {
  beforeEach(() => { localStorage.removeItem(GRID_KEY); localStorage.removeItem(LIMIT_KEY); });
  it('FE-618: рассчитывает минуты по ISO и HH:mm', () => { expect(durationMinutes(row.startTime, row.endTime)).toBe(90); expect(durationMinutes('09:00', '09:45')).toBe(45); });
  it('FE-619: не начисляет минуты для некорректных интервалов', () => { expect(durationMinutes('10:00', '09:00')).toBe(0); expect(durationMinutes('25:00', '26:00')).toBe(0); expect(durationMinutes('', '09:00')).toBe(0); });
  it('FE-620: суммирует записи по дисциплине и подгруппам', () => { const rows = [row, { ...row, id: 2, subgroupId: 9 }, { ...row, id: 3, disciplineId: 10 }]; expect(totalMinutes(rows)).toBe(270); expect([...disciplineMinutes(rows)]).toEqual([[5, 180], [10, 90]]); });
  it('FE-621: при редактировании исключает старую запись и другие группы', () => { const rows = [row, { ...row, id: 2, groupAcademicYearId: 4 }, { ...row, id: 3, disciplineId: 8 }]; expect(projectedMinutes(rows, '3', '5', 1, '09:00', '09:45')).toBe(45); expect(projectedMinutes(rows, '3', '5', null, '09:00', '09:45')).toBe(135); });
  it('FE-622: отображает дробные академические часы', () => { expect(formatAcademicHours(90)).toBe('2'); expect(formatAcademicHours(60)).toBe('1,33'); });
  it('FE-623: проверяет интервал и повторы', () => { const a = { start: '08:00', end: '09:30' }; expect(validSlots([a])).toBe(true); expect(validSlots([a, a])).toBe(false); expect(validSlots([])).toBe(false); expect(validSlots([{ start: '09:00', end: '08:00' }])).toBe(false); });
  it('FE-624: читает сохранённые интервалы или возвращает стандартные', () => { expect(readGridSlots()).toEqual(copyDefaultSlots()); const a = [{ start: '08:00', end: '09:30' }]; expect(writeEditorSetting(GRID_KEY, a)).toBe(true); expect(readGridSlots()).toEqual(a); localStorage.setItem(GRID_KEY, '{'); expect(readGridSlots()).toEqual(copyDefaultSlots()); });
  it('FE-625: сохраняет фактические интервалы при замене подсказок', () => { expect(gridSlots([row], [{ start: '11:00', end: '12:00' }])).toEqual([{ start: '08:15', end: '09:45' }, { start: '11:00', end: '12:00' }]); });
  it('FE-626: допускает нулевой лимит, но не дробные и отрицательные числа', () => { expect(parseLimit('0')).toBe(0); expect(parseLimit('999')).toBe(999); expect(parseLimit('1000')).toBeUndefined(); expect(parseLimit('1.5')).toBeUndefined(); expect(parseLimit('-1')).toBeUndefined(); });
  it('FE-627: считывает только корректные ключи и лимиты из браузера', () => { expect(readWeeklyLimits()).toEqual({}); expect(writeEditorSetting(LIMIT_KEY, { [limitKey(3, 5)]: 2, '3:6': 0, '3:7': -1, bad: 5 })).toBe(true); expect(readWeeklyLimits()).toEqual({ '3:5': 2, '3:6': 0 }); });
});
