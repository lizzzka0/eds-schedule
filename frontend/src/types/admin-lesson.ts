import type { AdminLessonType } from './admin-schedule';
import type { LessonConflict } from '../components/lesson-conflicts';
export interface AdminLessonInput {
  groupAcademicYearId: number;
  subgroupId: number | null;
  teacherId: number;
  disciplineId: number;
  classroomId: number | null;
  lessonDate: string;
  startTime: string;
  endTime: string;
  lessonType: AdminLessonType;
}
export interface AdminEditableLesson extends AdminLessonInput { readonly id: number; readonly scheduleId: number }
export interface AdminLessonContext {
  readonly scheduleId: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly groups: readonly { id: number; studyGroupId: number; course: number; studyGroup: { id: number; name: string; isActive: boolean } }[];
  readonly subgroups: readonly { id: number; studyGroupId: number; name: string; isActive: boolean }[];
  readonly teachers: readonly { id: number; lastName: string; firstName: string; middleName: string | null; isActive: boolean }[];
  readonly disciplines: readonly { id: number; name: string; isActive: boolean }[];
  readonly classrooms: readonly { id: number; number: string; isActive: boolean }[];
  readonly lessons: readonly AdminEditableLesson[];
  // Older servers may omit the report; the editor can recalculate it from the same snapshot.
  readonly conflicts?: readonly LessonConflict[];
}
