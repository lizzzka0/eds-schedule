import type { AdminEditableLesson, AdminLessonContext } from '../types/admin-lesson';
import { lessonTime } from './lesson-week-grid';

export function lessonConflictTitle(context: AdminLessonContext, row: AdminEditableLesson): string {
  const discipline = context.disciplines.find((item) => item.id === row.disciplineId)?.name ?? 'Дисциплина недоступна';
  const group = context.groups.find((item) => item.id === row.groupAcademicYearId)?.studyGroup.name ?? 'Группа недоступна';
  const subgroup = context.subgroups.find((item) => item.id === row.subgroupId)?.name;
  const teacher = context.teachers.find((item) => item.id === row.teacherId);
  const teacherName = teacher ? [teacher.lastName, teacher.firstName, teacher.middleName].filter(Boolean).join(' ') : 'Преподаватель недоступен';
  const room = context.classrooms.find((item) => item.id === row.classroomId)?.number;
  const date = row.lessonDate.slice(0, 10).split('-').reverse().join('.');
  return `${discipline} · ${group}${subgroup ? ` (${subgroup})` : ''} · ${teacherName} · ${room ? `ауд. ${room}` : 'без аудитории'} · ${date}, ${lessonTime(row.startTime)}–${lessonTime(row.endTime)}`;
}
