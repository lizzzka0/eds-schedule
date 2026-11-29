export class AcademicWeek {
  constructor(
    public readonly id: number,
    public readonly number: number,
    public readonly startDate: string,
    public readonly endDate: string,
    public readonly semesterId: number,
    public readonly semesterNumber: number,
    public readonly academicYearId: number,
    public readonly academicYear: string,
    public readonly hasPublishedSchedule: boolean,
  ) {}
}
