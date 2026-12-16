// Half-open intervals [start, end). Compare only lessons of the same version and day.
// DATE and TIME arrive as UTC Date values from Prisma or ISO strings in the browser.
export type ConflictReason = 'TEACHER' | 'CLASSROOM' | 'GROUP' | 'SUBGROUP' | 'GROUP_SUBGROUP';
export interface ConflictCandidate {
  scheduleId: number;
  groupAcademicYearId: number;
  subgroupId: number | null;
  teacherId: number;
  classroomId: number | null;
  lessonDate: string | Date;
  startTime: string | Date;
  endTime: string | Date;
}
export interface ConflictLesson extends ConflictCandidate { id: number }
export interface LessonConflict { lessonId: number; otherLessonId: number; reasons: ConflictReason[] }
function day(value: string | Date): string { return (value instanceof Date ? value.toISOString() : value).slice(0, 10); }
function clock(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(11, 19);
  return value.includes('T') ? value.slice(11, 19) : value.length === 5 ? `${value}:00` : value;
}
export function getConflictReasons(a: ConflictCandidate, b: ConflictCandidate): ConflictReason[] {
  if (a.scheduleId !== b.scheduleId || day(a.lessonDate) !== day(b.lessonDate)) return [];
  const startA = clock(a.startTime); const endA = clock(a.endTime);
  const startB = clock(b.startTime); const endB = clock(b.endTime);
  if (startA >= endA || startB >= endB || startA >= endB || startB >= endA) return [];
  const reasons: ConflictReason[] = [];
  if (a.teacherId > 0 && a.teacherId === b.teacherId) reasons.push('TEACHER');
  if (a.classroomId !== null && a.classroomId === b.classroomId) reasons.push('CLASSROOM');
  if (a.groupAcademicYearId > 0 && a.groupAcademicYearId === b.groupAcademicYearId) {
    if (a.subgroupId === null && b.subgroupId === null) reasons.push('GROUP');
    else if (a.subgroupId === null || b.subgroupId === null) reasons.push('GROUP_SUBGROUP');
    else if (a.subgroupId === b.subgroupId) reasons.push('SUBGROUP');
  }
  return reasons;
}
export function findLessonConflicts(rows: readonly ConflictLesson[]): LessonConflict[] {
  const sorted = [...rows].sort((a, b) => a.id - b.id);
  const conflicts: LessonConflict[] = [];
  // Each unordered pair is emitted once, with every reason attached to that pair.
  for (const a of sorted) {
    for (const b of sorted) {
      if (a.id >= b.id) continue;
      const reasons = getConflictReasons(a, b);
      if (reasons.length) conflicts.push({ lessonId: a.id, otherLessonId: b.id, reasons });
    }
  }
  return conflicts;
}

export const conflictLabels: Record<ConflictReason, string> = {
  TEACHER: 'Преподаватель занят', CLASSROOM: 'Аудитория занята',
  GROUP: 'Пересечение занятий группы', SUBGROUP: 'Пересечение занятий подгруппы',
  GROUP_SUBGROUP: 'Пересечение всей группы и подгруппы',
};
export function proposedConflicts(rows: readonly ConflictLesson[], candidate: ConflictCandidate, editingId: number | null): { lessonId: number; reasons: ConflictReason[] }[] {
  const conflicts: { lessonId: number; reasons: ConflictReason[] }[] = [];
  for (const row of rows) {
    if (row.id === editingId) continue;
    const reasons = getConflictReasons(candidate, row);
    if (reasons.length) conflicts.push({ lessonId: row.id, reasons });
  }
  return conflicts;
}
