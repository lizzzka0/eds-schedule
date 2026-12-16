import { describe, expect, it } from 'vitest';
import { findLessonConflicts, getConflictReasons, proposedConflicts } from './lesson-conflicts';
import type { ConflictLesson } from './lesson-conflicts';
const a: ConflictLesson = { id: 1, scheduleId: 7, groupAcademicYearId: 10, subgroupId: null, teacherId: 20, classroomId: 30, lessonDate: '2027-09-01T00:00:00Z', startTime: '1970-01-01T09:00:00Z', endTime: '1970-01-01T10:30:00Z' };
const b: ConflictLesson = { ...a, id: 2, groupAcademicYearId: 11, teacherId: 21, classroomId: 31, startTime: '10:00', endTime: '11:00' };
describe('Клиентский прогноз пересечений', () => {
  it('FE-637: сравнивает ISO-время и ЧЧ:ММ без сдвига часового пояса', () => { expect(getConflictReasons(a, { ...b, teacherId: a.teacherId })).toEqual(['TEACHER']); });
  it('FE-638: находит занятость аудитории между группами', () => { expect(getConflictReasons(a, { ...b, classroomId: a.classroomId })).toEqual(['CLASSROOM']); });
  it('FE-639: различает всю группу, одну подгруппу и разные подгруппы', () => { const same = { ...b, groupAcademicYearId: a.groupAcademicYearId }; expect(getConflictReasons(a, same)).toEqual(['GROUP']); expect(getConflictReasons(a, { ...same, subgroupId: 1 })).toEqual(['GROUP_SUBGROUP']); expect(getConflictReasons({ ...a, subgroupId: 1 }, { ...same, subgroupId: 1 })).toEqual(['SUBGROUP']); expect(getConflictReasons({ ...a, subgroupId: 1 }, { ...same, subgroupId: 2 })).toEqual([]); });
  it('FE-640: не считает незаполненные ресурсы и касание границ конфликтом', () => { expect(getConflictReasons({ ...a, classroomId: null }, { ...b, classroomId: null })).toEqual([]); expect(getConflictReasons(a, { ...a, startTime: '10:30', endTime: '11:00' })).toEqual([]); });
  it('FE-641: проверяет разные даты и версии отдельно', () => { expect(getConflictReasons(a, { ...a, lessonDate: '2027-09-02' })).toEqual([]); expect(getConflictReasons(a, { ...a, scheduleId: 8 })).toEqual([]); });
  it('FE-642: исключает редактируемое занятие, но проверяет копию', () => { expect(proposedConflicts([a], a, a.id)).toEqual([]); expect(proposedConflicts([a], a, null)).toEqual([{ lessonId: 1, reasons: ['TEACHER', 'CLASSROOM', 'GROUP'] }]); });
  it('FE-643: сравнивает прогноз со всеми занятиями, а не только текущей группой', () => { expect(proposedConflicts([a, b], { ...b, teacherId: a.teacherId }, b.id)).toEqual([{ lessonId: 1, reasons: ['TEACHER'] }]); });
  it('FE-644: объединяет причины и не дублирует пары', () => { expect(findLessonConflicts([{ ...a, id: 2 }, a])).toEqual([{ lessonId: 1, otherLessonId: 2, reasons: ['TEACHER', 'CLASSROOM', 'GROUP'] }]); });
});
