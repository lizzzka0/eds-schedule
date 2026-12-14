export type AdminStudyForm = 'FULL_TIME' | 'PART_TIME';

export interface StudyGroupInput {
  programId: number;
  name: string;
  studyForm: AdminStudyForm;
  isActive: boolean;
}

export interface SubgroupInput {
  studyGroupId: number;
  name: string;
  isActive: boolean;
}

export interface AdminStudyGroup extends StudyGroupInput { readonly id: number; }
export interface AdminSubgroup extends SubgroupInput { readonly id: number; }
