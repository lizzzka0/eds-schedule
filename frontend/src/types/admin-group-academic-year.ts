export interface GroupAcademicYearInput {
  studyGroupId: number;
  academicYearId: number;
  course: number;
}

export interface AdminGroupAcademicYear extends GroupAcademicYearInput {
  readonly id: number;
}
