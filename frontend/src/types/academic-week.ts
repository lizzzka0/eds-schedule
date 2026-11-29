export interface AcademicWeek {
  readonly id: number;
  readonly number: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly semesterId: number;
  readonly semesterNumber: number;
  readonly academicYearId: number;
  readonly academicYear: string;
  readonly hasPublishedSchedule: boolean;
}
