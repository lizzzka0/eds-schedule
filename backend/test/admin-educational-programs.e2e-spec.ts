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

describe(
  'AdminEducationalPrograms — интеграционное тестирование',
  () => {
    let app: INestApplication<App> | undefined;
    let prisma: PrismaService;

    let databaseVerified = false;

    let userId = 0;
    let firstProgramId = 0;
    let secondProgramId = 0;
    let testGroupId = 0;

    let username: string;
    let passwordHash: string;
    let prefix: string;

    const password =
      'Test-Programs-Password-2026!';

    const endpoint =
      '/api/admin/educational-programs';

    const publicGroupsEndpoint =
      '/api/study-groups';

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
      firstProgramId = 0;
      secondProgramId = 0;
      testGroupId = 0;

      username =
        `test-programs-${randomUUID()}`;

      prefix =
        `IT-PROGRAM-${randomUUID()}-`;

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

      const user =
        await prisma.user.create({
          data: {
            username,
            passwordHash,
            fullName: 'Тестовый методист',
            role: 'ADMIN',
            isActive: true,
          },
        });

      userId = user.id;

      // Создание первой программы

      const firstProgram =
        await prisma.educationalProgram.create({
          data: {
            name: `${prefix}A`,
          },
        });

      firstProgramId =
        firstProgram.id;

      // Создание второй программы

      const secondProgram =
        await prisma.educationalProgram.create({
          data: {
            name: `${prefix}B`,
          },
        });

      secondProgramId =
        secondProgram.id;
    });

    // ==========================================
    // Очистка тестовых данных
    // ==========================================

    afterEach(async () => {
      try {
        if (databaseVerified) {
          try {
            if (testGroupId > 0) {
              await prisma.studyGroup.deleteMany({
                where: {
                  id: testGroupId,
                },
              });
            }

            await prisma.educationalProgram.deleteMany({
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
        firstProgramId = 0;
        secondProgramId = 0;
        testGroupId = 0;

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

    async function countTestPrograms(): Promise<number> {
      return prisma.educationalProgram.count({
        where: {
          name: {
            startsWith: prefix,
          },
        },
      });
    }

    async function findFirstProgram() {
      return prisma.educationalProgram.findUnique({
        where: {
          id: firstProgramId,
        },
      });
    }

    async function createLinkedGroup() {
      const group =
        await prisma.studyGroup.create({
          data: {
            programId: firstProgramId,
            name: `${prefix}GROUP`,
            studyForm: 'FULL_TIME',
            isActive: true,
          },
        });

      testGroupId = group.id;

      return group;
    }

    // ==========================================
    // Защита административных маршрутов
    // ==========================================

    it('INT-143: запрещает все операции без авторизации', async () => {
      await api('get')
        .expect(401);

      await api(
        'get',
        `${endpoint}/${firstProgramId}`,
      ).expect(401);

      await api('post')
        .send(createData())
        .expect(401);

      await api(
        'put',
        `${endpoint}/${firstProgramId}`,
      )
        .send(createData())
        .expect(401);

      await api(
        'delete',
        `${endpoint}/${firstProgramId}`,
      ).expect(401);

      expect(
        await countTestPrograms(),
      ).toBe(2);

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name: `${prefix}A`,
      });
    });

    it('INT-144: запрещает изменение данных без Origin', async () => {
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
        `${endpoint}/${firstProgramId}`,
        cookie,
        null,
      )
        .send(createData())
        .expect(403);

      await api(
        'delete',
        `${endpoint}/${firstProgramId}`,
        cookie,
        null,
      ).expect(403);

      expect(
        await countTestPrograms(),
      ).toBe(2);

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name: `${prefix}A`,
      });
    });

    it('INT-145: запрещает операции из недоверенного источника', async () => {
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
        `${endpoint}/${firstProgramId}`,
        cookie,
        origin,
      )
        .send(createData())
        .expect(403);

      await api(
        'delete',
        `${endpoint}/${firstProgramId}`,
        cookie,
        origin,
      ).expect(403);

      expect(
        await countTestPrograms(),
      ).toBe(2);

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name: `${prefix}A`,
      });
    });

    // ==========================================
    // Получение образовательных программ
    // ==========================================

    it('INT-146: возвращает список образовательных программ', async () => {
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
          {
            id: firstProgramId,
            name: `${prefix}A`,
          },
          {
            id: secondProgramId,
            name: `${prefix}B`,
          },
        ]),
      );
    });

    it('INT-147: возвращает образовательную программу по идентификатору', async () => {
      const cookie = await authorize();

      const response = await api(
        'get',
        `${endpoint}/${firstProgramId}`,
        cookie,
      ).expect(200);

      expect(response.body).toEqual({
        id: firstProgramId,
        name: `${prefix}A`,
      });
    });

    // ==========================================
    // Создание образовательных программ
    // ==========================================

    it('INT-148: создаёт программу и сохраняет данные в PostgreSQL', async () => {
      const cookie = await authorize();

      const data = createData();

      const response = await api(
        'post',
        endpoint,
        cookie,
      )
        .send(data)
        .expect(201);

      expect(response.body)
        .toMatchObject(data);

      const program =
        await prisma.educationalProgram.findUnique({
          where: {
            name: data.name,
          },
        });

      expect(program)
        .toEqual(response.body);

      expect(
        await countTestPrograms(),
      ).toBe(3);
    });

    it('INT-149: нормализует наименование при создании программы', async () => {
      const cookie = await authorize();

      const data = createData();

      const response = await api(
        'post',
        endpoint,
        cookie,
      )
        .send({
          name: `  ${data.name}  `,
        })
        .expect(201);

      expect(response.body)
        .toMatchObject(data);

      const program =
        await prisma.educationalProgram.findUnique({
          where: {
            name: data.name,
          },
        });

      expect(program)
        .toMatchObject(data);

      expect(
        await countTestPrograms(),
      ).toBe(3);
    });

    it('INT-150: запрещает создание программы с существующим наименованием', async () => {
      const cookie = await authorize();

      await api(
        'post',
        endpoint,
        cookie,
      )
        .send({
          name: `${prefix}A`,
        })
        .expect(409);

      expect(
        await countTestPrograms(),
      ).toBe(2);
    });

    it('INT-151: проверяет уникальность после нормализации наименования', async () => {
      const cookie = await authorize();

      await api(
        'post',
        endpoint,
        cookie,
      )
        .send({
          name: `  ${prefix}A  `,
        })
        .expect(409);

      expect(
        await countTestPrograms(),
      ).toBe(2);
    });

    it('INT-152: отклоняет некорректные данные образовательной программы', async () => {
      const cookie = await authorize();

      const invalidBodies = [
        {},
        {
          name: '',
        },
        {
          name: '   ',
        },
        {
          name: 123,
        },
        {
          name: null,
        },
        {
          name: true,
        },
        {
          name: [],
        },
        {
          name: {},
        },
        {
          name: `${prefix}${'А'.repeat(256)}`,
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
        await countTestPrograms(),
      ).toBe(2);
    });

    it('INT-153: допускает наименование из 255 символов', async () => {
      const cookie = await authorize();

      const name =
        prefix +
        'А'.repeat(255 - prefix.length);

      const response = await api(
        'post',
        endpoint,
        cookie,
      )
        .send({
          name,
        })
        .expect(201);

      expect(response.body)
        .toMatchObject({
          name,
        });

      const program =
        await prisma.educationalProgram.findUnique({
          where: {
            name,
          },
        });

      expect(program?.name)
        .toHaveLength(255);

      expect(
        await countTestPrograms(),
      ).toBe(3);
    });

    // ==========================================
    // Редактирование образовательных программ
    // ==========================================

    it('INT-154: редактирует образовательную программу', async () => {
      const cookie = await authorize();

      const name =
        `${prefix}UPDATED`;

      const response = await api(
        'put',
        `${endpoint}/${firstProgramId}`,
        cookie,
      )
        .send({
          name: `  ${name}  `,
        })
        .expect(200);

      expect(response.body).toEqual({
        id: firstProgramId,
        name,
      });

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name,
      });

      expect(
        await countTestPrograms(),
      ).toBe(2);
    });

    it('INT-155: допускает сохранение прежнего наименования', async () => {
      const cookie = await authorize();

      await api(
        'put',
        `${endpoint}/${firstProgramId}`,
        cookie,
      )
        .send({
          name: `${prefix}A`,
        })
        .expect(200);

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name: `${prefix}A`,
      });
    });

    it('INT-156: запрещает дублирование наименований при редактировании', async () => {
      const cookie = await authorize();

      await api(
        'put',
        `${endpoint}/${firstProgramId}`,
        cookie,
      )
        .send({
          name: `${prefix}B`,
        })
        .expect(409);

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name: `${prefix}A`,
      });

      const secondProgram =
        await prisma.educationalProgram.findUnique({
          where: {
            id: secondProgramId,
          },
        });

      expect(secondProgram)
        .toEqual({
          id: secondProgramId,
          name: `${prefix}B`,
        });
    });

    it('INT-157: отклоняет некорректное редактирование без изменения записи', async () => {
      const cookie = await authorize();

      const originalProgram =
        await findFirstProgram();

      await api(
        'put',
        `${endpoint}/${firstProgramId}`,
        cookie,
      )
        .send({
          name: '   ',
        })
        .expect(400);

      expect(
        await findFirstProgram(),
      ).toEqual(originalProgram);
    });

    // ==========================================
    // Проверка идентификаторов
    // ==========================================

    it('INT-158: возвращает 404 для отсутствующей образовательной программы', async () => {
      const cookie = await authorize();

      const missingId = 2147483647;

      expect(
        await prisma.educationalProgram.findUnique({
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
        await countTestPrograms(),
      ).toBe(2);
    });

    it('INT-159: отклоняет некорректные идентификаторы', async () => {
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
        await countTestPrograms(),
      ).toBe(2);
    });

    // ==========================================
    // Завершение сеанса
    // ==========================================

    it('INT-160: запрещает операции после выхода из системы', async () => {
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
        'get',
        `${endpoint}/${firstProgramId}`,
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
        `${endpoint}/${firstProgramId}`,
        cookie,
      )
        .send(createData())
        .expect(401);

      await api(
        'delete',
        `${endpoint}/${firstProgramId}`,
        cookie,
      ).expect(401);

      expect(
        await countTestPrograms(),
      ).toBe(2);
    });

    // ==========================================
    // Удаление образовательных программ
    // ==========================================

    it('INT-161: удаляет программу, не связанную с учебными группами', async () => {
      const cookie = await authorize();

      await api(
        'delete',
        `${endpoint}/${firstProgramId}`,
        cookie,
      ).expect(204);

      expect(
        await findFirstProgram(),
      ).toBeNull();

      expect(
        await countTestPrograms(),
      ).toBe(1);

      await api(
        'get',
        `${endpoint}/${firstProgramId}`,
        cookie,
      ).expect(404);
    });

    it('INT-162: запрещает удаление программы, связанной с учебной группой', async () => {
      const cookie = await authorize();

      const group =
        await createLinkedGroup();

      await api(
        'delete',
        `${endpoint}/${firstProgramId}`,
        cookie,
      ).expect(409);

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name: `${prefix}A`,
      });

      const savedGroup =
        await prisma.studyGroup.findUnique({
          where: {
            id: group.id,
          },
        });

      expect(savedGroup)
        .toEqual(group);

      expect(savedGroup?.programId)
        .toBe(firstProgramId);

      expect(
        await countTestPrograms(),
      ).toBe(2);
    });

    // ==========================================
    // Взаимодействие связанных справочников
    // ==========================================

    it('INT-163: сохраняет связь с учебной группой при изменении наименования программы', async () => {
      const cookie = await authorize();

      const group =
        await createLinkedGroup();

      const name =
        `${prefix}RENAMED`;

      await api(
        'put',
        `${endpoint}/${firstProgramId}`,
        cookie,
      )
        .send({
          name,
        })
        .expect(200);

      expect(
        await findFirstProgram(),
      ).toEqual({
        id: firstProgramId,
        name,
      });

      const savedGroup =
        await prisma.studyGroup.findUnique({
          where: {
            id: group.id,
          },
        });

      expect(savedGroup)
        .toEqual(group);

      expect(savedGroup?.programId)
        .toBe(firstProgramId);
    });

    it('INT-164: отображает изменённое наименование программы в публичном справочнике групп', async () => {
      const cookie = await authorize();

      const group =
        await createLinkedGroup();

      const originalResponse =
        await api(
          'get',
          publicGroupsEndpoint,
        ).expect(200);

      expect(originalResponse.body)
        .toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: group.id,
              name: group.name,
              programId: firstProgramId,
              programName: `${prefix}A`,
              studyForm: 'FULL_TIME',
            }),
          ]),
        );

      const updatedName =
        `${prefix}PUBLIC-UPDATED`;

      await api(
        'put',
        `${endpoint}/${firstProgramId}`,
        cookie,
      )
        .send({
          name: updatedName,
        })
        .expect(200);

      const updatedResponse =
        await api(
          'get',
          publicGroupsEndpoint,
        ).expect(200);

      expect(updatedResponse.body)
        .toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: group.id,
              name: group.name,
              programId: firstProgramId,
              programName: updatedName,
              studyForm: 'FULL_TIME',
            }),
          ]),
        );

      expect(updatedResponse.body)
        .not.toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: group.id,
              programName: `${prefix}A`,
            }),
          ]),
        );
    });
  },
);