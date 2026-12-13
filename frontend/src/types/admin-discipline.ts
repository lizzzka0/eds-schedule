export interface AdminDiscipline {
  readonly id: number;

  readonly name: string;

  readonly shortName: string | null;

  readonly isActive: boolean;
}

export interface DisciplineInput {
  readonly name: string;

  readonly shortName: string | null;

  readonly isActive: boolean;
}

export type DisciplineStatusFilter =
  | 'all'
  | 'active'
  | 'inactive';