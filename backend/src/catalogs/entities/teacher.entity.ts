export class Teacher {
  constructor(
    public readonly id: number,
    public readonly lastName: string,
    public readonly firstName: string,
    public readonly middleName: string | null,
    public readonly fullName: string,
    public readonly title: string | null,
  ) {}
}
