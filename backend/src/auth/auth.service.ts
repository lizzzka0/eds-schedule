import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import {
  createHash,
  randomBytes,
} from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service';

import { PasswordService } from './password.service';

import {
  AuthenticatedUser,
} from './entities/authenticated-user';

export interface LoginResult {
  readonly user: AuthenticatedUser;
  readonly token: string;
  readonly expiresAt: Date;
}

@Injectable()
export class AuthService {
  private readonly sessionDurationMs =
    8 * 60 * 60 * 1000;

  private readonly tokenLength = 32;

  private readonly dummyPasswordHash = [
    'scrypt',
    '131072',
    '8',
    '1',
    '0'.repeat(32),
    '0'.repeat(128),
  ].join('$');

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  // ==========================================
  // Вход в систему
  // ==========================================

  public async login(
    username: string,
    password: string,
  ): Promise<LoginResult> {
    const normalizedUsername =
      username.trim();

    if (
      !/^[a-zA-Z0-9_.-]{3,100}$/.test(
        normalizedUsername,
      ) ||
      password.length === 0 ||
      Buffer.byteLength(password, 'utf8') > 1024
    ) {
      throw new UnauthorizedException(
        'Неверный логин или пароль',
      );
    }

    const user =
      await this.prisma.user.findUnique({
        where: {
          username: normalizedUsername,
        },
        select: {
          id: true,
          username: true,
          passwordHash: true,
          fullName: true,
          role: true,
          isActive: true,
        },
      });

    const passwordHash =
      user?.passwordHash ??
      this.dummyPasswordHash;

    const isPasswordValid =
      await this.passwordService.verify(
        password,
        passwordHash,
      );

    if (
      !user ||
      !user.isActive ||
      user.role !== 'ADMIN' ||
      !isPasswordValid
    ) {
      throw new UnauthorizedException(
        'Неверный логин или пароль',
      );
    }

    const token = randomBytes(
      this.tokenLength,
    ).toString('hex');

    const tokenHash =
      this.hashToken(token);

    const createdAt = new Date();

    const expiresAt = new Date(
      createdAt.getTime() +
      this.sessionDurationMs,
    );

    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        createdAt,
        expiresAt,
      },
    });

    return {
      user: new AuthenticatedUser(
        user.id,
        user.username,
        user.fullName,
        user.role,
      ),
      token,
      expiresAt,
    };
  }

  // ==========================================
  // Проверка действующего сеанса
  // ==========================================

  public async authenticate(
    token: string,
  ): Promise<AuthenticatedUser> {
    if (!this.isValidToken(token)) {
      throw new UnauthorizedException(
        'Требуется авторизация',
      );
    }

    const tokenHash =
      this.hashToken(token);

    const session =
      await this.prisma.session.findFirst({
        where: {
          tokenHash,

          revokedAt: null,

          expiresAt: {
            gt: new Date(),
          },

          user: {
            isActive: true,
            role: 'ADMIN',
          },
        },

        select: {
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
              role: true,
            },
          },
        },
      });

    if (!session) {
      throw new UnauthorizedException(
        'Сеанс авторизации недействителен',
      );
    }

    return new AuthenticatedUser(
      session.user.id,
      session.user.username,
      session.user.fullName,
      session.user.role,
    );
  }

  // ==========================================
  // Выход из системы
  // ==========================================

  public async logout(
    token: string,
  ): Promise<void> {
    if (!this.isValidToken(token)) {
      return;
    }

    const tokenHash =
      this.hashToken(token);

    await this.prisma.session.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },

      data: {
        revokedAt: new Date(),
      },
    });
  }

  // ==========================================
  // Внутренние методы
  // ==========================================

  private hashToken(
    token: string,
  ): string {
    return createHash('sha256')
      .update(token, 'utf8')
      .digest('hex');
  }

  private isValidToken(
    token: string,
  ): boolean {
    return (
      typeof token === 'string' &&
      /^[0-9a-f]{64}$/.test(token)
    );
  }
}
