import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { defineConfig } from 'prisma/config';

const testEnvironment = parse(
  readFileSync('.env.test', 'utf8'),
);

const databaseUrl =
  testEnvironment.TEST_DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'Не указана переменная TEST_DATABASE_URL',
  );
}

const url = new URL(databaseUrl);

if (
  url.protocol !== 'postgresql:' ||
  url.hostname !== 'localhost' ||
  url.port !== '5432' ||
  url.pathname !== '/eds_schedule_test' ||
  url.searchParams.get('schema') !== 'schedule'
) {
  throw new Error(
    'Миграции разрешены только для тестовой базы eds_schedule_test',
  );
}

export default defineConfig({
  schema: 'prisma/schema.prisma',

  migrations: {
    path: 'prisma/migrations',
  },

  datasource: {
    url: databaseUrl,
  },
});