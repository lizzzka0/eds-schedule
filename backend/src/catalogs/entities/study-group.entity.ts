export class StudyGroup {
  constructor(
    public readonly id: number,
    public readonly name: string,
    public readonly programId: number,
    public readonly programName: string,
    public readonly studyForm: string,
  ) {}
}
