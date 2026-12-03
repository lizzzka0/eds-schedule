import { Test } from '@nestjs/testing';

import type {
  INestApplication,
} from '@nestjs/common';

import request from 'supertest';

import type { App } from 'supertest/types';

import {
  createHash,
  randomUUID,
} from 'node:crypto';

import { AppModule } from '../src/app.module';

import {
  PrismaService,
} from '../src/prisma/prisma.service';

import {
  PasswordService,
} from '../src/auth/password.service';

import {
  getFrontendOrigin,
} from '../src/auth/frontend-origin';

import {
  SESSION_COOKIE_NAME,
} from '../src/auth/session-cookie';

describe('Auth — интеграционное тестирование', () => {
  let app: INestApplication<App> | undefined;

  let prisma: PrismaService;

  let userId = 0;

  let username: string;

  let passwordHash: string;

  const password = 'Test-Auth-Password-2026!';

  const fullName = 'Тестовый методист';

  // ==========================================
  // Подготовка тестового окружения
  // ==========================================

  beforeAll(async () => {
    const passwordService =
      new PasswordService();

    passwordHash =
      await passwordService.hash(password);
  });

  beforeEach(async () => {
    userId = 0;

    username = `test-auth-${randomUUID()}`;

    const moduleFixture =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app =
      moduleFixture.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    // Защита основной базы данных

    const databases = await prisma.$queryRaw<
      { database_name: string }[]
    >`
      SELECT current_database() AS database_name
    `;

    if (
      databases[0]?.database_name !==
      'eds_schedule_test'
    ) {
      throw new Error(
        'Тестирование авторизации разрешено только в eds_schedule_test',
      );
    }

    // Создаём отдельного тестового пользователя

    const user = await prisma.user.create({
      data: {
        username,
        passwordHash,
        fullName,
        role: 'ADMIN',
        isActive: true,
      },

      select: {
        id: true,
      },
    });

    userId = user.id;
  });

  // ==========================================
  // Очистка тестовых данных
  // ==========================================

  afterEach(async () => {
    try {
      if (userId > 0) {
        await prisma.session.deleteMany({
          where: {
            userId,
          },
        });

        await prisma.user.deleteMany({
          where: {
            id: userId,
            username,
          },
        });
      }
    } finally {
      userId = 0;

      if (app) {
        await app.close();
        app = undefined;
      }
    }
  });

  // ==========================================
  // Вспомогательные функции
  // ==========================================

  function getServer(): App {
    if (!app) {
      throw new Error(
        'Тестовое приложение не запущено',
      );
    }

    return app.getHttpServer();
  }

  function login(
    loginUsername = username,
    loginPassword = password,
  ) {
    return request(getServer())
      .post('/api/auth/login')
      .set('Origin', getFrontendOrigin())
      .send({
        username: loginUsername,
        password: loginPassword,
      });
  }

  function extractSessionCookie(
    header: unknown,
  ): string {
    const cookies = Array.isArray(header)
      ? header
      : [header];

    for (const cookie of cookies) {
      if (typeof cookie !== 'string') {
        continue;
      }

      const match = cookie.match(
        /^eds_session=([0-9a-f]{64})(?:;|$)/,
      );

      if (match) {
        return `${SESSION_COOKIE_NAME}=${match[1]}`;
      }
    }

    throw new Error(
      'Cookie авторизации не найдена',
    );
  }

  async function authorize(): Promise<string> {
    const response = await login()
      .expect(200);

    return extractSessionCookie(
      response.headers['set-cookie'],
    );
  }

  async function countSessions(): Promise<number> {
    return prisma.session.count({
      where: {
        userId,
      },
    });
  }

  // ==========================================
  // INT-66 — отсутствие авторизации
  // ==========================================

  it('INT-66: запрещает получение пользователя без авторизации', async () => {
    await request(getServer())
      .get('/api/auth/me')
      .expect(401);

    expect(await countSessions()).toBe(0);
  });

  // ==========================================
  // INT-67 — успешный вход
  // ==========================================

  it('INT-67: выполняет вход, создаёт сеанс и устанавливает cookie', async () => {
    const response = await login()
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body).toEqual({
      id: userId,
      username,
      fullName,
      role: 'ADMIN',
    });

    expect(response.body)
      .not.toHaveProperty('password');

    expect(response.body)
      .not.toHaveProperty('passwordHash');

    expect(response.body)
      .not.toHaveProperty('token');

    const cookieHeader =
      response.headers['set-cookie'];

    const cookieText = String(cookieHeader);

    expect(cookieText).toMatch(
      /;\s*HttpOnly(?:;|$)/i,
    );

    expect(cookieText).toMatch(
      /;\s*SameSite=Strict(?:;|$)/i,
    );

    expect(cookieText).toMatch(
      /;\s*Path=\/api(?:;|$)/i,
    );

    expect(cookieText).toMatch(
      /;\s*Expires=/i,
    );

    const cookie =
      extractSessionCookie(cookieHeader);

    const token = cookie.slice(
      SESSION_COOKIE_NAME.length + 1,
    );

    const expectedHash =
      createHash('sha256')
        .update(token, 'utf8')
        .digest('hex');

    const sessions =
      await prisma.session.findMany({
        where: {
          userId,
        },
      });

    expect(sessions).toHaveLength(1);

    const session = sessions[0];

    expect(session.tokenHash)
      .toBe(expectedHash);

    expect(session.tokenHash)
      .not.toBe(token);

    expect(session.revokedAt).toBeNull();

    expect(
      session.expiresAt.getTime() -
      session.createdAt.getTime(),
    ).toBe(8 * 60 * 60 * 1000);
  });

  // ==========================================
  // INT-68 — получение пользователя
  // ==========================================

  it('INT-68: возвращает сведения об авторизованном пользователе', async () => {
    const cookie = await authorize();

    const response = await request(
      getServer(),
    )
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body).toEqual({
      id: userId,
      username,
      fullName,
      role: 'ADMIN',
    });

    expect(response.body)
      .not.toHaveProperty('passwordHash');
  });

  // ==========================================
  // INT-69 — неправильный пароль
  // ==========================================

  it('INT-69: отклоняет вход с неправильным паролем', async () => {
    const response = await login(
      username,
      'Wrong-Password-2026!',
    ).expect(401);

    expect(response.body.message).toBe(
      'Неверный логин или пароль',
    );

    expect(
      response.headers['set-cookie'],
    ).toBeUndefined();

    expect(await countSessions()).toBe(0);
  });

  // ==========================================
  // INT-70 — несуществующий пользователь
  // ==========================================

  it('INT-70: отклоняет вход несуществующего пользователя', async () => {
    const response = await login(
      `missing-${randomUUID()}`,
    ).expect(401);

    expect(response.body.message).toBe(
      'Неверный логин или пароль',
    );

    expect(
      response.headers['set-cookie'],
    ).toBeUndefined();

    expect(await countSessions()).toBe(0);
  });

  // ==========================================
  // INT-71 — неактивная учётная запись
  // ==========================================

  it('INT-71: запрещает вход неактивного пользователя', async () => {
    await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        isActive: false,
      },
    });

    await login().expect(401);

    expect(await countSessions()).toBe(0);
  });

  // ==========================================
  // INT-72 — валидация запроса
  // ==========================================

  it('INT-72: отклоняет некорректную структуру запроса', async () => {
    const invalidBodies = [
      {},
      { username },
      { username: 123, password },
      { username, password: 123 },
      {
        username,
        password: 'a'.repeat(1025),
      },
    ];

    for (const body of invalidBodies) {
      await request(getServer())
        .post('/api/auth/login')
        .set('Origin', getFrontendOrigin())
        .send(body)
        .expect(400);
    }

    expect(await countSessions()).toBe(0);
  });

  // ==========================================
  // INT-73 — отсутствие Origin
  // ==========================================

  it('INT-73: запрещает вход без заголовка Origin', async () => {
    await request(getServer())
      .post('/api/auth/login')
      .send({
        username,
        password,
      })
      .expect(403);

    expect(await countSessions()).toBe(0);
  });

  // ==========================================
  // INT-74 — недоверенный Origin
  // ==========================================

  it('INT-74: запрещает вход и выход из недоверенного источника', async () => {
    const untrustedOrigin =
      'https://untrusted.example.com';

    await request(getServer())
      .post('/api/auth/login')
      .set('Origin', untrustedOrigin)
      .send({
        username,
        password,
      })
      .expect(403);

    expect(await countSessions()).toBe(0);

    const cookie = await authorize();

    await request(getServer())
      .post('/api/auth/logout')
      .set('Origin', untrustedOrigin)
      .set('Cookie', cookie)
      .expect(403);

    // Запрещённый запрос не завершил сеанс

    await request(getServer())
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(200);
  });

  // ==========================================
  // INT-75 — недействительный токен
  // ==========================================

  it('INT-75: отклоняет недействительные токены авторизации', async () => {
    const invalidTokens = [
      'invalid-token',
      'a'.repeat(64),
      'z'.repeat(64),
    ];

    for (const token of invalidTokens) {
      await request(getServer())
        .get('/api/auth/me')
        .set(
          'Cookie',
          `${SESSION_COOKIE_NAME}=${token}`,
        )
        .expect(401);
    }
  });

  // ==========================================
  // INT-76 — истечение срока сеанса
  // ==========================================

  it('INT-76: запрещает использование истёкшего сеанса', async () => {
    const cookie = await authorize();

    const now = Date.now();

    await prisma.session.updateMany({
      where: {
        userId,
      },

      data: {
        createdAt: new Date(
          now - 9 * 60 * 60 * 1000,
        ),

        expiresAt: new Date(
          now - 60 * 60 * 1000,
        ),
      },
    });

    await request(getServer())
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  // ==========================================
  // INT-77 — выход из системы
  // ==========================================

  it('INT-77: завершает сеанс и запрещает повторное использование токена', async () => {
    const cookie = await authorize();

    const response = await request(
      getServer(),
    )
      .post('/api/auth/logout')
      .set('Origin', getFrontendOrigin())
      .set('Cookie', cookie)
      .expect(204);

    expect(
      String(response.headers['set-cookie']),
    ).toContain('eds_session=;');

    const session =
      await prisma.session.findFirst({
        where: {
          userId,
        },
      });

    expect(session).not.toBeNull();

    expect(session?.revokedAt)
      .toBeInstanceOf(Date);

    await request(getServer())
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  // ==========================================
  // INT-78 — деактивация после входа
  // ==========================================

  it('INT-78: запрещает доступ после деактивации пользователя', async () => {
    const cookie = await authorize();

    await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        isActive: false,
      },
    });

    await request(getServer())
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  // ==========================================
  // INT-79 — повторный выход
  // ==========================================

  it('INT-79: допускает повторный выход и выход без cookie', async () => {
    const cookie = await authorize();

    for (let i = 0; i < 2; i += 1) {
      await request(getServer())
        .post('/api/auth/logout')
        .set('Origin', getFrontendOrigin())
        .set('Cookie', cookie)
        .expect(204);
    }

    await request(getServer())
      .post('/api/auth/logout')
      .set('Origin', getFrontendOrigin())
      .expect(204);

    expect(await countSessions()).toBe(1);
  });

  // ==========================================
  // INT-80 — ограничение попыток входа
  // ==========================================

  it('INT-80: блокирует шестую попытку входа за минуту', async () => {
    for (let i = 0; i < 5; i += 1) {
      await login(
        username,
        'Wrong-Password-2026!',
      ).expect(401);
    }

    const response = await login()
      .expect(429);

    expect(response.body.message).toBe(
      'Слишком много попыток входа. Попробуйте позднее.',
    );

    expect(await countSessions()).toBe(0);
  });

  // ==========================================
  // INT-81 — публичное расписание
  // ==========================================

  it('INT-81: сохраняет доступность публичного расписания без авторизации', async () => {
    const response = await request(
      getServer(),
    )
      .get('/api/lessons')
      .expect(200);

    expect(
      Array.isArray(response.body),
    ).toBe(true);

    expect(response.body).toHaveLength(15);

    await request(getServer())
      .get('/api/academic-weeks')
      .expect(200);

    await request(getServer())
      .get('/api/study-groups')
      .expect(200);
  });
});
