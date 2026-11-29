export interface Teacher {
  readonly id: number;
  readonly lastName: string;
  readonly firstName: string;
  readonly middleName: string | null;
  readonly fullName: string;
  readonly title: string | null;
}
