import {
  UnauthorizedException,
} from '@nestjs/common';

import { createHash } from 'node:crypto';

import { AuthService } from './auth.service';

import {
  AuthenticatedUser,
} from './entities/authenticated-user';

import {
  PasswordService,
} from './password.service';

import {
  PrismaService,
} from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;

  const username = 'test-methodist';
  const password = 'Test-Password-2026!';

  const now = new Date(
    '2026-12-03T10:00:00.000Z',
  );

  const user = {
    id: 1,
    username,
    passwordHash: 'test-password-hash',
    fullName: 'Тестовый методист',
    role: 'ADMIN' as const,
    isActive: true,
  };

  const publicUser = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
  };

  const token = 'a'.repeat(64);

  const tokenHash = createHash('sha256')
    .update(token, 'utf8')
    .digest('hex');

  const findUnique =
    jest.fn<Promise<unknown>, [unknown]>();

  const createSession =
    jest.fn<Promise<unknown>, [unknown]>();

  const findFirstSession =
    jest.fn<Promise<unknown>, [unknown]>();

  const updateManySessions =
    jest.fn<Promise<unknown>, [unknown]>();

  const verifyPassword =
    jest.fn<
      Promise<boolean>,
      [string, string]
    >();

  const prismaMock = {
    user: {
      findUnique,
    },

    session: {
      create: createSession,
      findFirst: findFirstSession,
      updateMany: updateManySessions,
    },
  };

  const passwordServiceMock = {
    verify: verifyPassword,
  };

  beforeEach(() => {
    jest.resetAllMocks();

    jest.useFakeTimers();
    jest.setSystemTime(now);

    findUnique.mockResolvedValue(user);

    verifyPassword.mockResolvedValue(true);

    createSession.mockResolvedValue({
      id: 1,
    });

    findFirstSession.mockResolvedValue({
      user: publicUser,
    });

    updateManySessions.mockResolvedValue({
      count: 1,
    });

    service = new AuthService(
      prismaMock as unknown as PrismaService,
      passwordServiceMock as unknown as PasswordService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ==========================================
  // Вход в систему
  // ==========================================

  it('BE-111: создаёт экземпляр AuthService', () => {
    expect(service).toBeDefined();
  });

  it('BE-112: создаёт сеанс при корректных учётных данных', async () => {
    const result = await service.login(
      username,
      password,
    );

    const expectedTokenHash =
      createHash('sha256')
        .update(result.token, 'utf8')
        .digest('hex');

    const expectedExpiresAt = new Date(
      now.getTime() + 8 * 60 * 60 * 1000,
    );

    expect(verifyPassword)
      .toHaveBeenCalledWith(
        password,
        user.passwordHash,
      );

    expect(result.user)
      .toBeInstanceOf(AuthenticatedUser);

    expect(result.user)
      .toEqual(publicUser);

    expect(result.user)
      .not.toHaveProperty('passwordHash');

    expect(result.user)
      .not.toHaveProperty('password');

    expect(result.token)
      .toMatch(/^[0-9a-f]{64}$/);

    expect(result.expiresAt)
      .toEqual(expectedExpiresAt);

    expect(createSession)
      .toHaveBeenCalledTimes(1);

    expect(createSession)
      .toHaveBeenCalledWith({
        data: {
          userId: user.id,
          tokenHash: expectedTokenHash,
          createdAt: now,
          expiresAt: expectedExpiresAt,
        },
      });

    expect(expectedTokenHash)
      .not.toBe(result.token);
  });

  it('BE-113: удаляет внешние пробелы из логина', async () => {
    await service.login(
      `  ${username}  `,
      password,
    );

    expect(findUnique)
      .toHaveBeenCalledWith({
        where: {
          username,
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
  });

  it('BE-114: отклоняет некорректный логин', async () => {
    const invalidUsernames = [
      '',
      'ab',
      'a'.repeat(101),
      'invalid username',
      'логин',
      'methodist@example.com',
    ];

    for (const invalidUsername of invalidUsernames) {
      await expect(
        service.login(
          invalidUsername,
          password,
        ),
      ).rejects.toThrow(
        UnauthorizedException,
      );
    }

    expect(findUnique)
      .not.toHaveBeenCalled();

    expect(verifyPassword)
      .not.toHaveBeenCalled();

    expect(createSession)
      .not.toHaveBeenCalled();
  });

  it('BE-115: отклоняет пустой и слишком длинный пароль', async () => {
    const invalidPasswords = [
      '',
      'a'.repeat(1025),
      'я'.repeat(513),
    ];

    for (const invalidPassword of invalidPasswords) {
      await expect(
        service.login(
          username,
          invalidPassword,
        ),
      ).rejects.toThrow(
        UnauthorizedException,
      );
    }

    expect(findUnique)
      .not.toHaveBeenCalled();

    expect(createSession)
      .not.toHaveBeenCalled();
  });

  it('BE-116: отклоняет вход несуществующего пользователя', async () => {
    findUnique.mockResolvedValueOnce(null);

    await expect(
      service.login(
        username,
        password,
      ),
    ).rejects.toThrow(
      'Неверный логин или пароль',
    );

    expect(verifyPassword)
      .toHaveBeenCalledWith(
        password,
        [
          'scrypt',
          '131072',
          '8',
          '1',
          '0'.repeat(32),
          '0'.repeat(128),
        ].join('$'),
      );

    expect(createSession)
      .not.toHaveBeenCalled();
  });

  it('BE-117: отклоняет неправильный пароль', async () => {
    verifyPassword.mockResolvedValueOnce(
      false,
    );

    await expect(
      service.login(
        username,
        'wrong-password',
      ),
    ).rejects.toThrow(
      'Неверный логин или пароль',
    );

    expect(createSession)
      .not.toHaveBeenCalled();
  });

  it('BE-118: запрещает вход неактивного пользователя', async () => {
    findUnique.mockResolvedValueOnce({
      ...user,
      isActive: false,
    });

    await expect(
      service.login(
        username,
        password,
      ),
    ).rejects.toThrow(
      'Неверный логин или пароль',
    );

    expect(verifyPassword)
      .toHaveBeenCalled();

    expect(createSession)
      .not.toHaveBeenCalled();
  });

  it('BE-119: генерирует разные токены для отдельных сеансов', async () => {
    const first = await service.login(
      username,
      password,
    );

    const second = await service.login(
      username,
      password,
    );

    expect(first.token)
      .not.toBe(second.token);

    expect(createSession)
      .toHaveBeenCalledTimes(2);
  });

  // ==========================================
  // Проверка сеанса
  // ==========================================

  it('BE-120: возвращает пользователя действующего сеанса', async () => {
    const result =
      await service.authenticate(token);

    expect(result)
      .toBeInstanceOf(AuthenticatedUser);

    expect(result)
      .toEqual(publicUser);

    expect(result)
      .not.toHaveProperty('passwordHash');

    expect(result)
      .not.toHaveProperty('token');

    expect(findFirstSession)
      .toHaveBeenCalledWith({
        where: {
          tokenHash,

          revokedAt: null,

          expiresAt: {
            gt: now,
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
  });

  it('BE-121: отклоняет токен некорректного формата', async () => {
    const invalidTokens = [
      '',
      'invalid-token',
      'a'.repeat(63),
      'a'.repeat(65),
      'z'.repeat(64),
    ];

    for (const invalidToken of invalidTokens) {
      await expect(
        service.authenticate(
          invalidToken,
        ),
      ).rejects.toThrow(
        'Требуется авторизация',
      );
    }

    expect(findFirstSession)
      .not.toHaveBeenCalled();
  });

  it('BE-122: отклоняет запрос при отсутствии действующего сеанса', async () => {
    findFirstSession.mockResolvedValueOnce(
      null,
    );

    await expect(
      service.authenticate(token),
    ).rejects.toThrow(
      'Сеанс авторизации недействителен',
    );

    expect(findFirstSession)
      .toHaveBeenCalledTimes(1);
  });

  // ==========================================
  // Выход из системы
  // ==========================================

  it('BE-123: отзывает сеанс при выходе из системы', async () => {
    await service.logout(token);

    expect(updateManySessions)
      .toHaveBeenCalledWith({
        where: {
          tokenHash,
          revokedAt: null,
        },

        data: {
          revokedAt: now,
        },
      });

    expect(updateManySessions)
      .toHaveBeenCalledTimes(1);
  });

  it('BE-124: игнорирует выход с некорректным токеном', async () => {
    await service.logout('');

    await service.logout(
      'invalid-token',
    );

    expect(updateManySessions)
      .not.toHaveBeenCalled();
  });

  it('BE-125: допускает повторный выход из системы', async () => {
    updateManySessions
      .mockResolvedValueOnce({
        count: 1,
      })
      .mockResolvedValueOnce({
        count: 0,
      });

    await expect(
      service.logout(token),
    ).resolves.toBeUndefined();

    await expect(
      service.logout(token),
    ).resolves.toBeUndefined();

    expect(updateManySessions)
      .toHaveBeenCalledTimes(2);
  });

  // ==========================================
  // Обработка ошибок
  // ==========================================

  it('BE-126: не подтверждает вход при ошибке создания сеанса', async () => {
    createSession.mockRejectedValueOnce(
      new Error(
        'Ошибка подключения к PostgreSQL',
      ),
    );

    await expect(
      service.login(
        username,
        password,
      ),
    ).rejects.toThrow(
      'Ошибка подключения к PostgreSQL',
    );
  });
});