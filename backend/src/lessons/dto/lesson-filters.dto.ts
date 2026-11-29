export class LessonFiltersDto {
  constructor(
    public readonly academicWeekId?: number,
    public readonly studyGroupId?: number,
    public readonly teacherId?: number,
    public readonly classroomId?: number,
  ) {}
}
