import { Test } from '@nestjs/testing';

import type {
  INestApplication,
} from '@nestjs/common';

import request from 'supertest';

import type {
  App,
} from 'supertest/types';

import {
  randomUUID,
} from 'node:crypto';

import {
  AppModule,
} from '../src/app.module';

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

describe('AdminDisciplines — интеграционное тестирование', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;

  let databaseVerified = false;

  let userId = 0;
  let activeDisciplineId = 0;
  let inactiveDisciplineId = 0;

  let username: string;
  let passwordHash: string;
  let prefix: string;

  const password =
    'Test-Disciplines-Password-2026!';

  const endpoint =
    '/api/admin/disciplines';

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
    databaseVerified = false;

    userId = 0;
    activeDisciplineId = 0;
    inactiveDisciplineId = 0;

    username =
      `test-disciplines-${randomUUID()}`;

    prefix = `IT-DISC-${randomUUID()}-`;

    const moduleFixture =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app =
      moduleFixture.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    // Защита основной базы данных

    const databases =
      await prisma.$queryRaw<
        { database_name: string }[]
      >`
        SELECT current_database() AS database_name
      `;

    if (
      databases[0]?.database_name !==
      'eds_schedule_test'
    ) {
      throw new Error(
        'Тестирование разрешено только в eds_schedule_test',
      );
    }

    databaseVerified = true;

    const user = await prisma.user.create({
      data: {
        username,
        passwordHash,
        fullName: 'Тестовый методист',
        role: 'ADMIN',
        isActive: true,
      },
    });

    userId = user.id;

    const activeDiscipline =
      await prisma.discipline.create({
        data: {
          name: `${prefix}A`,
          shortName: 'ACTIVE',
          isActive: true,
        },
      });

    activeDisciplineId =
      activeDiscipline.id;

    const inactiveDiscipline =
      await prisma.discipline.create({
        data: {
          name: `${prefix}B`,
          shortName: null,
          isActive: false,
        },
      });

    inactiveDisciplineId =
      inactiveDiscipline.id;
  });

  // ==========================================
  // Очистка тестовых данных
  // ==========================================

  afterEach(async () => {
    try {
      if (databaseVerified) {
        try {
          await prisma.discipline.deleteMany({
            where: {
              name: {
                startsWith: prefix,
              },
            },
          });
        } finally {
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
        }
      }
    } finally {
      databaseVerified = false;
      userId = 0;

      if (app) {
        await app.close();
        app = undefined;
      }
    }
  });

  // ==========================================
  // Вспомогательные методы
  // ==========================================

  function getServer(): App {
    if (!app) {
      throw new Error(
        'Тестовое приложение не запущено',
      );
    }

    return app.getHttpServer();
  }

  function createData(suffix = 'C') {
    return {
      name: `${prefix}${suffix}`,
      shortName: 'TEST',
      isActive: true,
    };
  }

  function api(
    method: 'get' | 'post' | 'put' | 'delete',
    path = endpoint,
    cookie?: string,
    origin: string | null = getFrontendOrigin(),
  ) {
    const req =
      request(getServer())[method](path);

    if (cookie) {
      req.set('Cookie', cookie);
    }

    if (origin !== null) {
      req.set('Origin', origin);
    }

    return req;
  }

  async function authorize(): Promise<string> {
    const response = await request(
      getServer(),
    )
      .post('/api/auth/login')
      .set('Origin', getFrontendOrigin())
      .send({
        username,
        password,
      })
      .expect(200);

    const header: unknown =
      response.headers['set-cookie'];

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

  async function countTestDisciplines(): Promise<number> {
    return prisma.discipline.count({
      where: {
        name: {
          startsWith: prefix,
        },
      },
    });
  }

  // ==========================================
  // Защита административных маршрутов
  // ==========================================

  it('INT-102: запрещает операции без авторизации', async () => {
    await api('get')
      .expect(401);

    await api(
      'get',
      `${endpoint}/${activeDisciplineId}`,
    ).expect(401);

    await api('post')
      .send(createData())
      .expect(401);

    await api(
      'put',
      `${endpoint}/${activeDisciplineId}`,
    )
      .send(createData())
      .expect(401);

    expect(
      await countTestDisciplines(),
    ).toBe(2);

    const discipline =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(discipline?.name)
      .toBe(`${prefix}A`);
  });

  it('INT-103: запрещает изменение данных без Origin', async () => {
    const cookie = await authorize();

    await api(
      'post',
      endpoint,
      cookie,
      null,
    )
      .send(createData())
      .expect(403);

    await api(
      'put',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
      null,
    )
      .send(createData())
      .expect(403);

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  it('INT-104: запрещает операции из недоверенного источника', async () => {
    const cookie = await authorize();

    const origin =
      'https://untrusted.example.com';

    await api(
      'post',
      endpoint,
      cookie,
      origin,
    )
      .send(createData())
      .expect(403);

    await api(
      'put',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
      origin,
    )
      .send(createData())
      .expect(403);

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  // ==========================================
  // Получение дисциплин
  // ==========================================

  it('INT-105: возвращает активные и неактивные дисциплины', async () => {
    const cookie = await authorize();

    const response = await api(
      'get',
      endpoint,
      cookie,
    )
      .expect(200)
      .expect(
        'Cache-Control',
        'no-store',
      );

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeDisciplineId,
          isActive: true,
        }),
        expect.objectContaining({
          id: inactiveDisciplineId,
          isActive: false,
        }),
      ]),
    );
  });

  it('INT-106: получает дисциплину по идентификатору', async () => {
    const cookie = await authorize();

    const response = await api(
      'get',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
    ).expect(200);

    expect(response.body).toEqual({
      id: activeDisciplineId,
      name: `${prefix}A`,
      shortName: 'ACTIVE',
      isActive: true,
    });
  });

  // ==========================================
  // Создание дисциплин
  // ==========================================

  it('INT-107: создаёт дисциплину и сохраняет нормализованные данные в PostgreSQL', async () => {
    const cookie = await authorize();

    const data = createData();

    const response = await api(
      'post',
      endpoint,
      cookie,
    )
      .send({
        ...data,
        name: ` ${data.name} `,
        shortName: ` ${data.shortName} `,
      })
      .expect(201);

    expect(response.body)
      .toMatchObject(data);

    const discipline =
      await prisma.discipline.findUnique({
        where: {
          name: data.name,
        },
      });

    expect(discipline)
      .toMatchObject(data);

    expect(
      await countTestDisciplines(),
    ).toBe(3);
  });

  it('INT-108: запрещает создание дисциплины с существующим наименованием', async () => {
    const cookie = await authorize();

    await api(
      'post',
      endpoint,
      cookie,
    )
      .send({
        ...createData(),
        name: `${prefix}A`,
      })
      .expect(409);

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  it('INT-109: отклоняет некорректные данные дисциплины', async () => {
    const cookie = await authorize();

    const data = createData();

    const invalidBodies = [
      {},
      {
        ...data,
        name: '',
      },
      {
        ...data,
        name: '   ',
      },
      {
        ...data,
        name: 'А'.repeat(256),
      },
      {
        ...data,
        name: 123,
      },
      {
        ...data,
        shortName: 123,
      },
      {
        ...data,
        shortName: 'А'.repeat(101),
      },
      {
        ...data,
        isActive: 'true',
      },
    ];

    for (const body of invalidBodies) {
      await api(
        'post',
        endpoint,
        cookie,
      )
        .send(body)
        .expect(400);
    }

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  // ==========================================
  // Редактирование дисциплин
  // ==========================================

  it('INT-110: обновляет дисциплину и сохраняет изменения в PostgreSQL', async () => {
    const cookie = await authorize();

    const data = {
      name: `${prefix}UPDATED`,
      shortName: 'UPDATED',
      isActive: true,
    };

    const response = await api(
      'put',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
    )
      .send(data)
      .expect(200);

    expect(response.body).toEqual({
      id: activeDisciplineId,
      ...data,
    });

    const discipline =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(discipline)
      .toMatchObject(data);
  });

  it('INT-111: запрещает присвоение наименования другой дисциплины', async () => {
    const cookie = await authorize();

    await api(
      'put',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
    )
      .send({
        ...createData(),
        name: `${prefix}B`,
      })
      .expect(409);

    const discipline =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(discipline?.name)
      .toBe(`${prefix}A`);
  });

  it('INT-112: возвращает 404 для отсутствующей дисциплины', async () => {
    const cookie = await authorize();

    const missingId = 2147483647;

    expect(
      await prisma.discipline.findUnique({
        where: {
          id: missingId,
        },
      }),
    ).toBeNull();

    await api(
      'get',
      `${endpoint}/${missingId}`,
      cookie,
    ).expect(404);

    await api(
      'put',
      `${endpoint}/${missingId}`,
      cookie,
    )
      .send(createData())
      .expect(404);
  });

  it('INT-113: отклоняет некорректные идентификаторы', async () => {
    const cookie = await authorize();

    for (const id of [
      '0',
      '-1',
      'abc',
      '1.5',
      '01',
      '2147483648',
    ]) {
      await api(
        'get',
        `${endpoint}/${id}`,
        cookie,
      ).expect(400);

      await api(
        'put',
        `${endpoint}/${id}`,
        cookie,
      )
        .send(createData())
        .expect(400);
    }
  });

  // ==========================================
  // Управление активностью
  // ==========================================

  it('INT-114: деактивирует и повторно активирует дисциплину', async () => {
    const cookie = await authorize();

    const data = {
      name: `${prefix}A`,
      shortName: 'ACTIVE',
      isActive: false,
    };

    await api(
      'put',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
    )
      .send(data)
      .expect(200);

    const inactive =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(inactive).not.toBeNull();

    expect(inactive?.isActive)
      .toBe(false);

    const adminResponse = await api(
      'get',
      endpoint,
      cookie,
    ).expect(200);

    expect(adminResponse.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeDisciplineId,
          isActive: false,
        }),
      ]),
    );

    await api(
      'put',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
    )
      .send({
        ...data,
        isActive: true,
      })
      .expect(200);

    const active =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(active?.isActive)
      .toBe(true);

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  it('INT-115: запрещает операции после выхода из системы', async () => {
    const cookie = await authorize();

    await api(
      'post',
      '/api/auth/logout',
      cookie,
    ).expect(204);

    await api(
      'get',
      endpoint,
      cookie,
    ).expect(401);

    await api(
      'post',
      endpoint,
      cookie,
    )
      .send(createData())
      .expect(401);

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  // ==========================================
  // Удаление дисциплин
  // ==========================================

  it('INT-116: удаляет дисциплину, не связанную с занятиями', async () => {
    const cookie = await authorize();

    await api(
      'delete',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
    ).expect(204);

    const discipline =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(discipline).toBeNull();

    expect(
      await countTestDisciplines(),
    ).toBe(1);

    await api(
      'get',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
    ).expect(404);
  });

  it('INT-117: запрещает удаление дисциплины, связанной с занятием', async () => {
    const cookie = await authorize();

    const sourceLesson =
      await prisma.lesson.findFirst();

    if (!sourceLesson) {
      throw new Error(
        'В тестовой базе отсутствуют демонстрационные занятия',
      );
    }

    const lesson =
      await prisma.lesson.create({
        data: {
          scheduleId:
            sourceLesson.scheduleId,

          groupAcademicYearId:
            sourceLesson.groupAcademicYearId,

          subgroupId:
            sourceLesson.subgroupId,

          teacherId:
            sourceLesson.teacherId,

          disciplineId:
            activeDisciplineId,

          classroomId:
            sourceLesson.classroomId,

          lessonDate:
            sourceLesson.lessonDate,

          startTime:
            sourceLesson.startTime,

          endTime:
            sourceLesson.endTime,

          lessonType:
            sourceLesson.lessonType,
        },
      });

    try {
      await api(
        'delete',
        `${endpoint}/${activeDisciplineId}`,
        cookie,
      ).expect(409);

      const discipline =
        await prisma.discipline.findUnique({
          where: {
            id: activeDisciplineId,
          },
        });

      expect(discipline)
        .not.toBeNull();

      const savedLesson =
        await prisma.lesson.findUnique({
          where: {
            id: lesson.id,
          },
        });

      expect(savedLesson?.disciplineId)
        .toBe(activeDisciplineId);

      expect(
        await countTestDisciplines(),
      ).toBe(2);
    } finally {
      await prisma.lesson.deleteMany({
        where: {
          id: lesson.id,
        },
      });
    }
  });

  it('INT-118: возвращает 404 при удалении отсутствующей дисциплины', async () => {
    const cookie = await authorize();

    const missingId = 2147483647;

    expect(
      await prisma.discipline.findUnique({
        where: {
          id: missingId,
        },
      }),
    ).toBeNull();

    await api(
      'delete',
      `${endpoint}/${missingId}`,
      cookie,
    ).expect(404);

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  it('INT-119: отклоняет некорректные идентификаторы при удалении', async () => {
    const cookie = await authorize();

    for (const id of [
      '0',
      '-1',
      'abc',
      '1.5',
      '01',
      '2147483648',
    ]) {
      await api(
        'delete',
        `${endpoint}/${id}`,
        cookie,
      ).expect(400);
    }

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  it('INT-120: запрещает удаление без авторизации', async () => {
    await api(
      'delete',
      `${endpoint}/${activeDisciplineId}`,
    ).expect(401);

    const discipline =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(discipline)
      .not.toBeNull();

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });

  it('INT-121: запрещает удаление без Origin и из недоверенного источника', async () => {
    const cookie = await authorize();

    await api(
      'delete',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
      null,
    ).expect(403);

    await api(
      'delete',
      `${endpoint}/${activeDisciplineId}`,
      cookie,
      'https://untrusted.example.com',
    ).expect(403);

    const discipline =
      await prisma.discipline.findUnique({
        where: {
          id: activeDisciplineId,
        },
      });

    expect(discipline)
      .not.toBeNull();

    expect(
      await countTestDisciplines(),
    ).toBe(2);
  });
});