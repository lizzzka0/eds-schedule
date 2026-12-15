export interface PeriodInput { startDate: string; endDate: string }
export interface AcademicYearInput extends PeriodInput { name: string }
export interface SemesterInput extends PeriodInput { academicYearId: number; number: number }
export interface AcademicWeekInput extends PeriodInput { semesterId: number; number: number }
export interface AdminAcademicYear extends AcademicYearInput { readonly id: number }
export interface AdminSemester extends SemesterInput { readonly id: number }
export interface AdminAcademicWeek extends AcademicWeekInput { readonly id: number }
