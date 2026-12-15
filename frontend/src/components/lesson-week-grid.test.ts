import { describe, expect, it } from 'vitest';
import { dayTitle, filterLessons, gridDays, gridSlots, lessonTime, plusDays } from './lesson-week-grid';
import type { AdminEditableLesson } from '../types/admin-lesson';
const lesson: AdminEditableLesson = { id: 1, scheduleId: 2, groupAcademicYearId: 3, subgroupId: null, teacherId: 4, disciplineId: 5, classroomId: 6, lessonDate: '2027-09-01T00:00:00Z', startTime: '1970-01-01T08:15:00Z', endTime: '1970-01-01T09:00:00Z', lessonType: 'LECTURE' };
describe('Временная сетка конструктора', () => {
  it('FE-610: сохраняет календарные даты при переходе месяца и года', () => { expect(plusDays('2027-12-31', 1)).toBe('2028-01-01'); expect(plusDays('2028-03-01', -1)).toBe('2028-02-29'); });
  it('FE-611: ограничивает страницу семью днями и концом периода', () => { expect(gridDays('2027-09-01', '2027-09-09')).toHaveLength(7); expect(gridDays('2027-09-08', '2027-09-09')).toEqual(['2027-09-08', '2027-09-09']); });
  it('FE-612: сохраняет нестандартные интервалы и устраняет повторы', () => { const slots = gridSlots([lesson, { ...lesson, id: 2 }]); expect(slots[0]).toEqual({ start: '08:15', end: '09:00' }); expect(slots.filter((slot) => slot.start === '08:15')).toHaveLength(1); expect(slots.some((slot) => slot.start === '09:00')).toBe(true); });
  it('FE-613: фильтрует по трём справочным измерениям', () => { for (const [view, id] of [['group', '3'], ['teacher', '4'], ['classroom', '6']] as const) { expect(filterLessons([lesson], view, id)).toEqual([lesson]); expect(filterLessons([lesson], view, '999')).toEqual([]); } });
  it('FE-614: режим все не скрывает занятий без аудитории', () => { const row = { ...lesson, classroomId: null }; expect(filterLessons([row], 'classroom', 'all')).toEqual([row]); expect(filterLessons([row], 'classroom', '6')).toEqual([]); });
  it('FE-615: форматирует время и заголовок дня в UTC', () => { expect(lessonTime(lesson.startTime)).toBe('08:15'); expect(lessonTime('10:45')).toBe('10:45'); expect(dayTitle('2027-09-01')).toMatch(/среда/i); });
});
