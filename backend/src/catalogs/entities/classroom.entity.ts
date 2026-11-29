export class Classroom {
  constructor(
    public readonly id: number,
    public readonly number: string,
    public readonly name: string | null,
    public readonly capacity: number | null,
  ) {}
}
