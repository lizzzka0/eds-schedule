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

describe('AdminTeachers — интеграционное тестирование', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;

  let databaseVerified = false;

  let userId = 0;
  let activeTeacherId = 0;
  let inactiveTeacherId = 0;
  let testLessonId = 0;

  let username: string;
  let passwordHash: string;
  let prefix: string;

  const password =
    'Test-Teachers-Password-2026!';

  const endpoint =
    '/api/admin/teachers';

  const publicEndpoint =
    '/api/teachers';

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
    activeTeacherId = 0;
    inactiveTeacherId = 0;
    testLessonId = 0;

    username =
      `test-teachers-${randomUUID()}`;

    prefix =
      `IT-TEACH-${randomUUID()}-`;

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

    // Создание временного методиста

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

    // Создание активного преподавателя

    const activeTeacher =
      await prisma.teacher.create({
        data: {
          lastName: `${prefix}A`,
          firstName: 'Александр',
          middleName: 'Сергеевич',
          title: 'Доцент',
          isActive: true,
        },
      });

    activeTeacherId =
      activeTeacher.id;

    // Создание неактивного преподавателя

    const inactiveTeacher =
      await prisma.teacher.create({
        data: {
          lastName: `${prefix}B`,
          firstName: 'Михаил',
          middleName: null,
          title: null,
          isActive: false,
        },
      });

    inactiveTeacherId =
      inactiveTeacher.id;
  });

  // ==========================================
  // Очистка тестовых данных
  // ==========================================

  afterEach(async () => {
    try {
      if (databaseVerified) {
        try {
          if (testLessonId > 0) {
            await prisma.lesson.deleteMany({
              where: {
                id: testLessonId,
              },
            });
          }

          await prisma.teacher.deleteMany({
            where: {
              OR: [
                {
                  lastName: {
                    startsWith: prefix,
                  },
                },
                {
                  firstName: {
                    startsWith: prefix,
                  },
                },
              ],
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
      testLessonId = 0;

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
      lastName: `${prefix}${suffix}`,
      firstName: 'Павел',
      middleName: 'Николаевич',
      title: 'Преподаватель',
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

  async function countTestTeachers(): Promise<number> {
    return prisma.teacher.count({
      where: {
        lastName: {
          startsWith: prefix,
        },
      },
    });
  }

  async function createLinkedLesson() {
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
            activeTeacherId,

          disciplineId:
            sourceLesson.disciplineId,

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

    testLessonId = lesson.id;

    return lesson;
  }

  // ==========================================
  // Защита административных маршрутов
  // ==========================================

  it('INT-122: запрещает все операции без авторизации', async () => {
    await api('get')
      .expect(401);

    await api(
      'get',
      `${endpoint}/${activeTeacherId}`,
    ).expect(401);

    await api('post')
      .send(createData())
      .expect(401);

    await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
    )
      .send(createData())
      .expect(401);

    await api(
      'delete',
      `${endpoint}/${activeTeacherId}`,
    ).expect(401);

    expect(
      await countTestTeachers(),
    ).toBe(2);

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher?.lastName)
      .toBe(`${prefix}A`);
  });

  it('INT-123: запрещает изменение данных без Origin', async () => {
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
      `${endpoint}/${activeTeacherId}`,
      cookie,
      null,
    )
      .send(createData())
      .expect(403);

    await api(
      'delete',
      `${endpoint}/${activeTeacherId}`,
      cookie,
      null,
    ).expect(403);

    expect(
      await countTestTeachers(),
    ).toBe(2);

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher?.lastName)
      .toBe(`${prefix}A`);
  });

  it('INT-124: запрещает операции из недоверенного источника', async () => {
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
      `${endpoint}/${activeTeacherId}`,
      cookie,
      origin,
    )
      .send(createData())
      .expect(403);

    await api(
      'delete',
      `${endpoint}/${activeTeacherId}`,
      cookie,
      origin,
    ).expect(403);

    expect(
      await countTestTeachers(),
    ).toBe(2);

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher?.lastName)
      .toBe(`${prefix}A`);
  });

  // ==========================================
  // Получение преподавателей
  // ==========================================

  it('INT-125: возвращает активных и неактивных преподавателей', async () => {
    const cookie = await authorize();

    const response = await api(
      'get',
      endpoint,
      cookie,
    )
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeTeacherId,
          isActive: true,
        }),
        expect.objectContaining({
          id: inactiveTeacherId,
          isActive: false,
        }),
      ]),
    );
  });

  it('INT-126: получает преподавателя по идентификатору', async () => {
    const cookie = await authorize();

    const response = await api(
      'get',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    ).expect(200);

    expect(response.body).toEqual({
      id: activeTeacherId,
      lastName: `${prefix}A`,
      firstName: 'Александр',
      middleName: 'Сергеевич',
      title: 'Доцент',
      isActive: true,
    });
  });

  it('INT-127: публичный справочник возвращает только активных преподавателей', async () => {
    const response = await api(
      'get',
      publicEndpoint,
    ).expect(200);

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeTeacherId,

          fullName:
            `${prefix}A Александр Сергеевич`,

          title: 'Доцент',
        }),
      ]),
    );

    expect(response.body).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: inactiveTeacherId,
        }),
      ]),
    );
  });

  // ==========================================
  // Создание преподавателей
  // ==========================================

  it('INT-128: создаёт преподавателя и сохраняет нормализованные данные', async () => {
    const cookie = await authorize();

    const data = createData();

    const response = await api(
      'post',
      endpoint,
      cookie,
    )
      .send({
        ...data,
        lastName: ` ${data.lastName} `,
        firstName: ` ${data.firstName} `,
        middleName: ` ${data.middleName} `,
        title: ` ${data.title} `,
      })
      .expect(201);

    expect(response.body)
      .toMatchObject(data);

    const teacher =
      await prisma.teacher.findFirst({
        where: {
          lastName: data.lastName,
          firstName: data.firstName,
        },
      });

    expect(teacher)
      .toMatchObject(data);

    expect(
      await countTestTeachers(),
    ).toBe(3);
  });

  it('INT-129: создаёт преподавателя без отчества и титула', async () => {
    const cookie = await authorize();

    const data = {
      lastName: `${prefix}C`,
      firstName: 'Анна',
      isActive: true,
    };

    const response = await api(
      'post',
      endpoint,
      cookie,
    )
      .send(data)
      .expect(201);

    expect(response.body)
      .toMatchObject({
        ...data,
        middleName: null,
        title: null,
      });

    const teacher =
      await prisma.teacher.findFirst({
        where: {
          lastName: data.lastName,
        },
      });

    expect(teacher)
      .toMatchObject({
        ...data,
        middleName: null,
        title: null,
      });
  });

  it('INT-130: допускает преподавателей с одинаковыми ФИО', async () => {
    const cookie = await authorize();

    const data = {
      lastName: `${prefix}A`,
      firstName: 'Александр',
      middleName: 'Сергеевич',
      title: 'Доцент',
      isActive: true,
    };

    await api(
      'post',
      endpoint,
      cookie,
    )
      .send(data)
      .expect(201);

    const teachers =
      await prisma.teacher.findMany({
        where: {
          lastName: data.lastName,
          firstName: data.firstName,
          middleName: data.middleName,
        },
      });

    expect(teachers)
      .toHaveLength(2);

    expect(
      new Set(
        teachers.map(
          (teacher) => teacher.id,
        ),
      ).size,
    ).toBe(2);

    expect(
      await countTestTeachers(),
    ).toBe(3);
  });

  it('INT-131: отклоняет некорректные данные преподавателя', async () => {
    const cookie = await authorize();

    const data = {
      ...createData(),
      firstName: `${prefix}Имя`,
    };

    const invalidBodies = [
      {},
      {
        ...data,
        lastName: '',
      },
      {
        ...data,
        lastName: '   ',
      },
      {
        ...data,
        lastName: 123,
      },
      {
        ...data,
        lastName: 'А'.repeat(101),
      },
      {
        ...data,
        firstName: '',
      },
      {
        ...data,
        firstName: 123,
      },
      {
        ...data,
        firstName: 'А'.repeat(101),
      },
      {
        ...data,
        middleName: 123,
      },
      {
        ...data,
        middleName: 'А'.repeat(101),
      },
      {
        ...data,
        title: 123,
      },
      {
        ...data,
        title: 'А'.repeat(151),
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
      await countTestTeachers(),
    ).toBe(2);

    expect(
      await prisma.teacher.count({
        where: {
          firstName: {
            startsWith: prefix,
          },
        },
      }),
    ).toBe(0);
  });

  // ==========================================
  // Редактирование преподавателей
  // ==========================================

  it('INT-132: обновляет преподавателя и сохраняет изменения в PostgreSQL', async () => {
    const cookie = await authorize();

    const data = {
      lastName: `${prefix}UPDATED`,
      firstName: 'Павел',
      middleName: 'Николаевич',
      title: 'Профессор',
      isActive: true,
    };

    const response = await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    )
      .send(data)
      .expect(200);

    expect(response.body).toEqual({
      id: activeTeacherId,
      ...data,
    });

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher)
      .toMatchObject(data);
  });

  it('INT-133: очищает необязательные поля преподавателя', async () => {
    const cookie = await authorize();

    const data = {
      lastName: `${prefix}A`,
      firstName: 'Александр',
      middleName: '   ',
      title: '',
      isActive: true,
    };

    const response = await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    )
      .send(data)
      .expect(200);

    expect(response.body)
      .toMatchObject({
        middleName: null,
        title: null,
      });

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher)
      .toMatchObject({
        middleName: null,
        title: null,
      });
  });

  it('INT-134: допускает совпадение ФИО при редактировании', async () => {
    const cookie = await authorize();

    const data = {
      lastName: `${prefix}A`,
      firstName: 'Александр',
      middleName: 'Сергеевич',
      title: 'Доцент',
      isActive: true,
    };

    await api(
      'put',
      `${endpoint}/${inactiveTeacherId}`,
      cookie,
    )
      .send(data)
      .expect(200);

    const teachers =
      await prisma.teacher.findMany({
        where: {
          lastName: data.lastName,
          firstName: data.firstName,
          middleName: data.middleName,
        },
      });

    expect(teachers)
      .toHaveLength(2);

    expect(
      teachers.map(
        (teacher) => teacher.id,
      ),
    ).toEqual(
      expect.arrayContaining([
        activeTeacherId,
        inactiveTeacherId,
      ]),
    );
  });

  it('INT-135: отклоняет некорректное редактирование без изменения записи', async () => {
    const cookie = await authorize();

    const originalTeacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    )
      .send({
        ...createData(),
        firstName: '',
      })
      .expect(400);

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher)
      .toEqual(originalTeacher);
  });

  // ==========================================
  // Проверка идентификаторов
  // ==========================================

  it('INT-136: возвращает 404 для отсутствующего преподавателя', async () => {
    const cookie = await authorize();

    const missingId = 2147483647;

    expect(
      await prisma.teacher.findUnique({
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

    await api(
      'delete',
      `${endpoint}/${missingId}`,
      cookie,
    ).expect(404);

    expect(
      await countTestTeachers(),
    ).toBe(2);
  });

  it('INT-137: отклоняет некорректные идентификаторы', async () => {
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

      await api(
        'delete',
        `${endpoint}/${id}`,
        cookie,
      ).expect(400);
    }

    expect(
      await countTestTeachers(),
    ).toBe(2);
  });

  // ==========================================
  // Управление активностью
  // ==========================================

  it('INT-138: деактивирует и повторно активирует преподавателя', async () => {
    const cookie = await authorize();

    const data = {
      lastName: `${prefix}A`,
      firstName: 'Александр',
      middleName: 'Сергеевич',
      title: 'Доцент',
      isActive: false,
    };

    await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    )
      .send(data)
      .expect(200);

    const inactive =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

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
          id: activeTeacherId,
          isActive: false,
        }),
      ]),
    );

    const publicResponse = await api(
      'get',
      publicEndpoint,
    ).expect(200);

    expect(publicResponse.body).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeTeacherId,
        }),
      ]),
    );

    // Повторная активация

    await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    )
      .send({
        ...data,
        isActive: true,
      })
      .expect(200);

    const active =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(active?.isActive)
      .toBe(true);

    const updatedPublicResponse =
      await api(
        'get',
        publicEndpoint,
      ).expect(200);

    expect(updatedPublicResponse.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: activeTeacherId,
        }),
      ]),
    );

    expect(
      await countTestTeachers(),
    ).toBe(2);
  });

  // ==========================================
  // Завершение сеанса
  // ==========================================

  it('INT-139: запрещает операции после выхода из системы', async () => {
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

    await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    )
      .send(createData())
      .expect(401);

    await api(
      'delete',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    ).expect(401);

    expect(
      await countTestTeachers(),
    ).toBe(2);
  });

  // ==========================================
  // Удаление преподавателей
  // ==========================================

  it('INT-140: удаляет преподавателя, не связанного с занятиями', async () => {
    const cookie = await authorize();

    await api(
      'delete',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    ).expect(204);

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher)
      .toBeNull();

    expect(
      await countTestTeachers(),
    ).toBe(1);

    await api(
      'get',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    ).expect(404);
  });

  it('INT-141: запрещает удаление преподавателя, связанного с занятием', async () => {
    const cookie = await authorize();

    const lesson =
      await createLinkedLesson();

    await api(
      'delete',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    ).expect(409);

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher)
      .not.toBeNull();

    const savedLesson =
      await prisma.lesson.findUnique({
        where: {
          id: lesson.id,
        },
      });

    expect(savedLesson?.teacherId)
      .toBe(activeTeacherId);

    expect(
      await countTestTeachers(),
    ).toBe(2);
  });

  it('INT-142: допускает деактивацию связанного преподавателя без удаления занятия', async () => {
    const cookie = await authorize();

    const lesson =
      await createLinkedLesson();

    await api(
      'put',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    )
      .send({
        lastName: `${prefix}A`,
        firstName: 'Александр',
        middleName: 'Сергеевич',
        title: 'Доцент',
        isActive: false,
      })
      .expect(200);

    const teacher =
      await prisma.teacher.findUnique({
        where: {
          id: activeTeacherId,
        },
      });

    expect(teacher?.isActive)
      .toBe(false);

    const savedLesson =
      await prisma.lesson.findUnique({
        where: {
          id: lesson.id,
        },
      });

    expect(savedLesson)
      .toEqual(lesson);

    expect(savedLesson?.teacherId)
      .toBe(activeTeacherId);

    // Деактивация не отменяет ограничение
    // внешнего ключа

    await api(
      'delete',
      `${endpoint}/${activeTeacherId}`,
      cookie,
    ).expect(409);

    expect(
      await countTestTeachers(),
    ).toBe(2);
  });
});