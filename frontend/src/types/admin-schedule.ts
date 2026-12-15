export type AdminScheduleStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type AdminLessonType = 'LECTURE' | 'SEMINAR' | 'PRACTICAL' | 'CONSULTATION' | 'EXAM' | 'CREDIT';

export interface AdminScheduleSummary {
  readonly id: number;
  readonly academicWeekId: number;
  readonly version: number;
  readonly status: AdminScheduleStatus;
  readonly createdAt: string;
  readonly publishedAt: string | null;
  readonly createdById: number | null;
  readonly publishedById: number | null;
  readonly _count: { readonly lessons: number };
}

export interface AdminScheduleLesson {
  readonly id: number;
  readonly lessonDate: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly lessonType: AdminLessonType;
  readonly discipline: { readonly name: string };
  readonly teacher: { readonly lastName: string; readonly firstName: string; readonly middleName: string | null };
  readonly classroom: { readonly number: string } | null;
  readonly subgroup: { readonly name: string } | null;
  readonly groupAcademicYear: { readonly course: number; readonly studyGroup: { readonly name: string } };
}

export interface AdminScheduleDetail extends AdminScheduleSummary {
  readonly lessons: readonly AdminScheduleLesson[];
}
