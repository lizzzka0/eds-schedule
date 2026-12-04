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

describe('AdminClassrooms — интеграционное тестирование', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;

  let databaseVerified = false;

  let userId = 0;
  let activeClassroomId = 0;
  let inactiveClassroomId = 0;

  let username: string;
  let passwordHash: string;
  let prefix: string;

  const password =
    'Test-Classrooms-Password-2026!';

  const endpoint =
    '/api/admin/classrooms';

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
    activeClassroomId = 0;
    inactiveClassroomId = 0;

    username =
      `test-classrooms-${randomUUID()}`;

    prefix = `IT-${randomUUID()
      .replace(/-/g, '')
      .slice(0, 20)}-`;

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

    const activeClassroom =
      await prisma.classroom.create({
        data: {
          number: `${prefix}A`,
          name: 'Активная аудитория',
          capacity: 30,
          isActive: true,
        },
      });

    activeClassroomId =
      activeClassroom.id;

    const inactiveClassroom =
      await prisma.classroom.create({
        data: {
          number: `${prefix}B`,
          name: 'Неактивная аудитория',
          capacity: 20,
          isActive: false,
        },
      });

    inactiveClassroomId =
      inactiveClassroom.id;
  });

  // ==========================================
  // Очистка тестовых данных
  // ==========================================

  afterEach(async () => {
    try {
      if (databaseVerified) {
        try {
          await prisma.classroom.deleteMany({
            where: {
              number: {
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

  function createData(
    suffix = 'C',
  ) {
    return {
      number: `${prefix}${suffix}`,
      name: 'Тестовая аудитория',
      capacity: 40,
      isActive: true,
    };
  }

  async function authorize(): Promise<string> {
    const response = await request(
      getServer(),
    )
      .post('/api/auth/login')
      .set(
        'Origin',
        getFrontendOrigin(),
      )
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

  async function countTestClassrooms(): Promise<number> {
    return prisma.classroom.count({
      where: {
        number: {
          startsWith: prefix,
        },
      },
    });
  }

  // ==========================================
  // INT-82 — защита административных маршрутов
  // ==========================================

  it('INT-82: запрещает административные операции без авторизации', async () => {
    await request(getServer())
      .get(endpoint)
      .expect(401);

    await request(getServer())
      .get(
        `${endpoint}/${activeClassroomId}`,
      )
      .expect(401);

    await request(getServer())
      .post(endpoint)
      .set('Origin', getFrontendOrigin())
      .send(createData())
      .expect(401);

    await request(getServer())
      .put(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Origin', getFrontendOrigin())
      .send(createData())
      .expect(401);

    expect(
      await countTestClassrooms(),
    ).toBe(2);

    const classroom =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(classroom?.number)
      .toBe(`${prefix}A`);
  });

  // ==========================================
  // INT-83 — отсутствие Origin
  // ==========================================

  it('INT-83: запрещает изменение данных без Origin', async () => {
    const cookie = await authorize();

    await request(getServer())
      .post(endpoint)
      .set('Cookie', cookie)
      .send(createData())
      .expect(403);

    await request(getServer())
      .put(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .send(createData())
      .expect(403);

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-84 — недоверенный Origin
  // ==========================================

  it('INT-84: запрещает операции из недоверенного источника', async () => {
    const cookie = await authorize();

    const untrustedOrigin =
      'https://untrusted.example.com';

    await request(getServer())
      .post(endpoint)
      .set('Cookie', cookie)
      .set('Origin', untrustedOrigin)
      .send(createData())
      .expect(403);

    await request(getServer())
      .put(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .set('Origin', untrustedOrigin)
      .send(createData())
      .expect(403);

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-85 — получение списка аудиторий
  // ==========================================

  it('INT-85: возвращает активные и неактивные аудитории методисту', async () => {
    const cookie = await authorize();

    const response =
      await request(getServer())
        .get(endpoint)
        .set('Cookie', cookie)
        .expect(200)
        .expect(
          'Cache-Control',
          'no-store',
        );

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeClassroomId,
          isActive: true,
        }),
        expect.objectContaining({
          id: inactiveClassroomId,
          isActive: false,
        }),
      ]),
    );

    const publicResponse =
      await request(getServer())
        .get('/api/classrooms')
        .expect(200);

    expect(publicResponse.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeClassroomId,
        }),
      ]),
    );

    expect(publicResponse.body).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: inactiveClassroomId,
        }),
      ]),
    );
  });

  // ==========================================
  // INT-86 — получение одной аудитории
  // ==========================================

  it('INT-86: получает аудиторию по идентификатору', async () => {
    const cookie = await authorize();

    const response =
      await request(getServer())
        .get(
          `${endpoint}/${activeClassroomId}`,
        )
        .set('Cookie', cookie)
        .expect(200);

    expect(response.body).toEqual({
      id: activeClassroomId,
      number: `${prefix}A`,
      name: 'Активная аудитория',
      capacity: 30,
      isActive: true,
    });
  });

  // ==========================================
  // INT-87 — создание аудитории
  // ==========================================

  it('INT-87: создаёт аудиторию и сохраняет нормализованные данные в PostgreSQL', async () => {
    const cookie = await authorize();

    const data = createData();

    const response =
      await request(getServer())
        .post(endpoint)
        .set('Cookie', cookie)
        .set('Origin', getFrontendOrigin())
        .send({
          ...data,
          number: ` ${data.number} `,
          name: ` ${data.name} `,
        })
        .expect(201);

    expect(response.body)
      .toMatchObject(data);

    const classroom =
      await prisma.classroom.findUnique({
        where: {
          number: data.number,
        },
      });

    expect(classroom).not.toBeNull();

    expect(classroom)
      .toMatchObject(data);

    expect(
      await countTestClassrooms(),
    ).toBe(3);
  });

  // ==========================================
  // INT-88 — уникальность номера
  // ==========================================

  it('INT-88: запрещает создание аудитории с существующим номером', async () => {
    const cookie = await authorize();

    await request(getServer())
      .post(endpoint)
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .send({
        ...createData(),
        number: `${prefix}A`,
      })
      .expect(409);

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-89 — валидация данных
  // ==========================================

  it('INT-89: отклоняет некорректные данные аудитории', async () => {
    const cookie = await authorize();

    const data = createData();

    const invalidBodies = [
      {},
      {
        ...data,
        number: '',
      },
      {
        ...data,
        number: '1'.repeat(31),
      },
      {
        ...data,
        name: 123,
      },
      {
        ...data,
        capacity: 0,
      },
      {
        ...data,
        capacity: -10,
      },
      {
        ...data,
        capacity: 10.5,
      },
      {
        ...data,
        isActive: 'true',
      },
    ];

    for (const body of invalidBodies) {
      await request(getServer())
        .post(endpoint)
        .set('Cookie', cookie)
        .set('Origin', getFrontendOrigin())
        .send(body)
        .expect(400);
    }

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-90 — редактирование аудитории
  // ==========================================

  it('INT-90: обновляет аудиторию и сохраняет изменения в PostgreSQL', async () => {
    const cookie = await authorize();

    const data = {
      number: `${prefix}A`,
      name: 'Обновлённая аудитория',
      capacity: 50,
      isActive: true,
    };

    const response =
      await request(getServer())
        .put(
          `${endpoint}/${activeClassroomId}`,
        )
        .set('Cookie', cookie)
        .set('Origin', getFrontendOrigin())
        .send(data)
        .expect(200);

    expect(response.body).toEqual({
      id: activeClassroomId,
      ...data,
    });

    const classroom =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(classroom)
      .toMatchObject(data);
  });

  // ==========================================
  // INT-91 — конфликт при редактировании
  // ==========================================

  it('INT-91: запрещает присвоение номера другой аудитории', async () => {
    const cookie = await authorize();

    await request(getServer())
      .put(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .send({
        ...createData(),
        number: `${prefix}B`,
      })
      .expect(409);

    const classroom =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(classroom?.number)
      .toBe(`${prefix}A`);
  });

  // ==========================================
  // INT-92 — отсутствующая аудитория
  // ==========================================

  it('INT-92: возвращает 404 для отсутствующей аудитории', async () => {
    const cookie = await authorize();

    const missingId = 2147483647;

    expect(
      await prisma.classroom.findUnique({
        where: {
          id: missingId,
        },
      }),
    ).toBeNull();

    await request(getServer())
      .get(`${endpoint}/${missingId}`)
      .set('Cookie', cookie)
      .expect(404);

    await request(getServer())
      .put(`${endpoint}/${missingId}`)
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .send(createData())
      .expect(404);
  });

  // ==========================================
  // INT-93 — некорректный идентификатор
  // ==========================================

  it('INT-93: отклоняет некорректные идентификаторы', async () => {
    const cookie = await authorize();

    for (const id of [
      '0',
      '-1',
      'abc',
      '1.5',
      '01',
      '2147483648',
    ]) {
      await request(getServer())
        .get(`${endpoint}/${id}`)
        .set('Cookie', cookie)
        .expect(400);

      await request(getServer())
        .put(`${endpoint}/${id}`)
        .set('Cookie', cookie)
        .set('Origin', getFrontendOrigin())
        .send(createData())
        .expect(400);
    }
  });

  // ==========================================
  // INT-94 — управление активностью
  // ==========================================

  it('INT-94: деактивирует и повторно активирует аудиторию без удаления записи', async () => {
    const cookie = await authorize();

    const data = {
      number: `${prefix}A`,
      name: 'Активная аудитория',
      capacity: 30,
      isActive: false,
    };

    await request(getServer())
      .put(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .send(data)
      .expect(200);

    const inactive =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(inactive).not.toBeNull();

    expect(inactive?.isActive)
      .toBe(false);

    const publicBefore =
      await request(getServer())
        .get('/api/classrooms')
        .expect(200);

    expect(publicBefore.body).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeClassroomId,
        }),
      ]),
    );

    const adminResponse =
      await request(getServer())
        .get(endpoint)
        .set('Cookie', cookie)
        .expect(200);

    expect(adminResponse.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeClassroomId,
          isActive: false,
        }),
      ]),
    );

    // Повторная активация

    await request(getServer())
      .put(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .send({
        ...data,
        isActive: true,
      })
      .expect(200);

    const active =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(active?.isActive)
      .toBe(true);

    const publicAfter =
      await request(getServer())
        .get('/api/classrooms')
        .expect(200);

    expect(publicAfter.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeClassroomId,
        }),
      ]),
    );

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-95 — завершение сеанса
  // ==========================================

  it('INT-95: запрещает административные операции после выхода из системы', async () => {
    const cookie = await authorize();

    await request(getServer())
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .expect(204);

    await request(getServer())
      .get(endpoint)
      .set('Cookie', cookie)
      .expect(401);

    await request(getServer())
      .post(endpoint)
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .send(createData())
      .expect(401);

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-96 — успешное удаление
  // ==========================================

  it('INT-96: удаляет аудиторию, не связанную с занятиями', async () => {
    const cookie = await authorize();

    await request(getServer())
      .delete(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .expect(204);

    const classroom =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(classroom).toBeNull();

    expect(
      await countTestClassrooms(),
    ).toBe(1);

    await request(getServer())
      .get(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .expect(404);
  });

  // ==========================================
  // INT-97 — защита связанных данных
  // ==========================================

  it('INT-97: запрещает удаление аудитории, связанной с занятием', async () => {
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
            sourceLesson.disciplineId,

          classroomId:
            activeClassroomId,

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
      await request(getServer())
        .delete(
          `${endpoint}/${activeClassroomId}`,
        )
        .set('Cookie', cookie)
        .set('Origin', getFrontendOrigin())
        .expect(409);

      const classroom =
        await prisma.classroom.findUnique({
          where: {
            id: activeClassroomId,
          },
        });

      expect(classroom).not.toBeNull();

      const savedLesson =
        await prisma.lesson.findUnique({
          where: {
            id: lesson.id,
          },
        });

      expect(savedLesson?.classroomId)
        .toBe(activeClassroomId);

      expect(
        await countTestClassrooms(),
      ).toBe(2);
    } finally {
      await prisma.lesson.deleteMany({
        where: {
          id: lesson.id,
        },
      });
    }
  });

  // ==========================================
  // INT-98 — отсутствующая аудитория
  // ==========================================

  it('INT-98: возвращает 404 при удалении отсутствующей аудитории', async () => {
    const cookie = await authorize();

    const missingId = 2147483647;

    expect(
      await prisma.classroom.findUnique({
        where: {
          id: missingId,
        },
      }),
    ).toBeNull();

    await request(getServer())
      .delete(`${endpoint}/${missingId}`)
      .set('Cookie', cookie)
      .set('Origin', getFrontendOrigin())
      .expect(404);

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-99 — некорректный идентификатор
  // ==========================================

  it('INT-99: отклоняет некорректные идентификаторы при удалении', async () => {
    const cookie = await authorize();

    for (const id of [
      '0',
      '-1',
      'abc',
      '1.5',
      '01',
      '2147483648',
    ]) {
      await request(getServer())
        .delete(`${endpoint}/${id}`)
        .set('Cookie', cookie)
        .set('Origin', getFrontendOrigin())
        .expect(400);
    }

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-100 — отсутствие авторизации
  // ==========================================

  it('INT-100: запрещает удаление без авторизации', async () => {
    await request(getServer())
      .delete(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Origin', getFrontendOrigin())
      .expect(401);

    const classroom =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(classroom).not.toBeNull();

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });

  // ==========================================
  // INT-101 — защита от CSRF
  // ==========================================

  it('INT-101: запрещает удаление без Origin и из недоверенного источника', async () => {
    const cookie = await authorize();

    await request(getServer())
      .delete(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .expect(403);

    await request(getServer())
      .delete(
        `${endpoint}/${activeClassroomId}`,
      )
      .set('Cookie', cookie)
      .set(
        'Origin',
        'https://untrusted.example.com',
      )
      .expect(403);

    const classroom =
      await prisma.classroom.findUnique({
        where: {
          id: activeClassroomId,
        },
      });

    expect(classroom).not.toBeNull();

    expect(
      await countTestClassrooms(),
    ).toBe(2);
  });
});
