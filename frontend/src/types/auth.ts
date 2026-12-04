export interface AuthenticatedUser {
  readonly id: number;
  readonly username: string;
  readonly fullName: string;
  readonly role: 'ADMIN';
}

export interface LoginCredentials {
  readonly username: string;
  readonly password: string;
}
