export class AuthenticatedUser {
  constructor(
    public readonly id: number,
    public readonly username: string,
    public readonly fullName: string,
    public readonly role: 'ADMIN',
  ) {}
}
