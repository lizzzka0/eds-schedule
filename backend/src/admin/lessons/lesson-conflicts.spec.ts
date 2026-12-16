import { findLessonConflicts, getConflictReasons } from './lesson-conflicts';
import type { ConflictLesson } from './lesson-conflicts';
const a: ConflictLesson = { id: 1, scheduleId: 7, groupAcademicYearId: 10, subgroupId: null, teacherId: 20, classroomId: 30, lessonDate: new Date('2027-09-01T00:00:00Z'), startTime: new Date('1970-01-01T09:00:00Z'), endTime: new Date('1970-01-01T10:30:00Z') };
const b: ConflictLesson = { ...a, id: 2, groupAcademicYearId: 11, teacherId: 21, classroomId: 31, startTime: new Date('1970-01-01T10:00:00Z'), endTime: new Date('1970-01-01T11:00:00Z') };
describe('Пересечения занятий', () => {
  it('BE-531: выявляет частичное пересечение преподавателя', () => { expect(getConflictReasons(a, { ...b, teacherId: a.teacherId })).toEqual(['TEACHER']); });
  it('BE-532: выявляет занятость аудитории', () => { expect(getConflictReasons(a, { ...b, classroomId: a.classroomId })).toEqual(['CLASSROOM']); });
  it('BE-533: не считает две неназначенные аудитории конфликтом', () => { expect(getConflictReasons({ ...a, classroomId: null }, { ...b, classroomId: null })).toEqual([]); });
  it('BE-534: выявляет пересечение занятий всей группы', () => { expect(getConflictReasons(a, { ...b, groupAcademicYearId: a.groupAcademicYearId })).toEqual(['GROUP']); });
  it('BE-535: проверяет пересечение группы и подгруппы в обоих порядках', () => { const sub = { ...b, groupAcademicYearId: a.groupAcademicYearId, subgroupId: 5 }; expect(getConflictReasons(a, sub)).toEqual(['GROUP_SUBGROUP']); expect(getConflictReasons(sub, a)).toEqual(['GROUP_SUBGROUP']); });
  it('BE-536: выявляет пересечение одной подгруппы', () => { expect(getConflictReasons({ ...a, subgroupId: 5 }, { ...b, groupAcademicYearId: a.groupAcademicYearId, subgroupId: 5 })).toEqual(['SUBGROUP']); });
  it('BE-537: разрешает параллельные разные подгруппы с разными ресурсами', () => { expect(getConflictReasons({ ...a, subgroupId: 5 }, { ...b, groupAcademicYearId: a.groupAcademicYearId, subgroupId: 6 })).toEqual([]); });
  it('BE-538: находит все причины одной пары', () => { const second = { ...a, id: 2 }; expect(getConflictReasons(a, second)).toEqual(['TEACHER', 'CLASSROOM', 'GROUP']); });
  it('BE-539: не считает касание границ пересечением', () => { expect(getConflictReasons(a, { ...a, startTime: a.endTime, endTime: b.endTime })).toEqual([]); });
  it('BE-540: изолирует даты и версии', () => { expect(getConflictReasons(a, { ...a, lessonDate: '2027-09-02' })).toEqual([]); expect(getConflictReasons(a, { ...a, scheduleId: 8 })).toEqual([]); });
  it('BE-541: обнаруживает вложенный интервал', () => { expect(getConflictReasons(a, { ...b, teacherId: a.teacherId, startTime: '09:15', endTime: '09:45' })).toEqual(['TEACHER']); });
  it('BE-542: возвращает каждую пару единожды в стабильном порядке', () => { const second = { ...a, id: 2 }; const third = { ...a, id: 3 }; expect(findLessonConflicts([third, a, second]).map(({ lessonId, otherLessonId }) => [lessonId, otherLessonId])).toEqual([[1, 2], [1, 3], [2, 3]]); expect(findLessonConflicts([a])).toEqual([]); });
});
