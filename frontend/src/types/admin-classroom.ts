export interface AdminClassroom {
  readonly id: number;

  readonly number: string;

  readonly name: string | null;

  readonly capacity: number | null;

  readonly isActive: boolean;
}

export interface ClassroomInput {
  readonly number: string;

  readonly name: string | null;

  readonly capacity: number | null;

  readonly isActive: boolean;
}

export type ClassroomStatusFilter =
  | 'all'
  | 'active'
  | 'inactive';
