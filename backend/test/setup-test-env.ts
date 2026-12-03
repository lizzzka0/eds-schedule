import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'dotenv';

const testEnvironment = parse(
  readFileSync(
    resolve(process.cwd(), '.env.test'),
    'utf8',
  ),
);

const databaseUrl =
  testEnvironment.TEST_DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL не настроен',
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
    'Интеграционные тесты разрешены только в базе eds_schedule_test',
  );
}

process.env.NODE_ENV = 'test';

process.env.DATABASE_URL = databaseUrl;

process.env.DOTENV_CONFIG_OVERRIDE = 'false';
