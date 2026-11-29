export type StudyForm = 'FULL_TIME' | 'PART_TIME';

export interface StudyGroup {
  readonly id: number;
  readonly name: string;
  readonly programId: number;
  readonly programName: string;
  readonly studyForm: StudyForm;
}
