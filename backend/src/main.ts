import 'dotenv/config';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';

import {
  getFrontendOrigin,
} from './auth/frontend-origin';

async function bootstrap(): Promise<void> {
  const frontendOrigin =
    getFrontendOrigin();

  const app = await NestFactory.create(
    AppModule,
  );

  // Корректное завершение работы приложения

  app.enableShutdownHooks();

  // Настройка взаимодействия frontend и backend

  app.enableCors({
    origin: frontendOrigin,
    credentials: true,
  });

  // Запуск серверного приложения

  await app.listen(
    process.env.PORT ?? 3000,
  );
}

void bootstrap();
