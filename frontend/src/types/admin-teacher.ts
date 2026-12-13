export interface AdminTeacher {
  readonly id: number;

  readonly lastName: string;

  readonly firstName: string;

  readonly middleName: string | null;

  readonly title: string | null;

  readonly isActive: boolean;
}

export interface TeacherInput {
  readonly lastName: string;

  readonly firstName: string;

  readonly middleName: string | null;

  readonly title: string | null;

  readonly isActive: boolean;
}

export type TeacherStatusFilter =
  | 'all'
  | 'active'
  | 'inactive';