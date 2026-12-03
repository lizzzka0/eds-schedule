import 'reflect-metadata';

import { readFileSync } from 'node:fs';

import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

interface AdminInput {
  readonly username: string;
  readonly password: string;
  readonly fullName: string;
}

function parseInput(): AdminInput {
  const input: unknown = JSON.parse(
    readFileSync(0, 'utf8'),
  );

  if (
    typeof input !== 'object' ||
    input === null ||
    !('username' in input) ||
    !('password' in input) ||
    !('fullName' in input) ||
    typeof input.username !== 'string' ||
    typeof input.password !== 'string' ||
    typeof input.fullName !== 'string'
  ) {
    throw new Error(
      'Некорректные данные пользователя',
    );
  }

  const username = input.username.trim();
  const password = input.password;
  const fullName = input.fullName.trim();

  if (
    !/^[a-zA-Z0-9_.-]{3,100}$/.test(username)
  ) {
    throw new Error(
      'Логин должен содержать от 3 до 100 допустимых символов',
    );
  }

  if (
    Array.from(password).length < 15 ||
    Buffer.byteLength(password, 'utf8') > 1024
  ) {
    throw new Error(
      'Пароль должен содержать не менее 15 символов и не более 1024 байт',
    );
  }

  if (
    fullName.length === 0 ||
    fullName.length > 255
  ) {
    throw new Error(
      'Некорректная длина ФИО',
    );
  }

  return {
    username,
    password,
    fullName,
  };
}

function checkDatabaseConfiguration(): void {
  const databaseUrl =
    process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL не настроен',
    );
  }

  const url = new URL(databaseUrl);

  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== 'localhost' ||
    url.port !== '5432' ||
    url.pathname !== '/eds_schedule' ||
    url.searchParams.get('schema') !== 'schedule'
  ) {
    throw new Error(
      'Создание администратора разрешено только в основной локальной базе eds_schedule',
    );
  }
}

async function main(): Promise<void> {
  const input = parseInput();

  checkDatabaseConfiguration();

  const prisma = new PrismaService();
  const passwordService = new PasswordService();

  try {
    await prisma.$connect();

    const databases = await prisma.$queryRaw<
      { database_name: string }[]
    >`
      SELECT current_database() AS database_name
    `;

    if (
      databases[0]?.database_name !== 'eds_schedule'
    ) {
      throw new Error(
        'Подключение установлено не к основной базе',
      );
    }

    const existingUser =
      await prisma.user.findUnique({
        where: {
          username: input.username,
        },
        select: {
          id: true,
        },
      });

    if (existingUser) {
      console.error(
        'Пользователь с таким логином уже существует',
      );

      process.exitCode = 1;

      return;
    }

    const passwordHash =
      await passwordService.hash(
        input.password,
      );

    const user = await prisma.user.create({
      data: {
        username: input.username,
        passwordHash,
        fullName: input.fullName,
        role: 'ADMIN',
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    console.log(
      'Учётная запись успешно создана',
    );

    console.table(user);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch(() => {
  console.error(
    'Не удалось создать учётную запись. Проверьте введённые данные и подключение к PostgreSQL.',
  );

  process.exitCode = 1;
});
