import {
  Module,
} from '@nestjs/common';

import {
  PrismaModule,
} from '../../prisma/prisma.module';

import {
  AuthModule,
} from '../../auth/auth.module';

import {
  AdminDisciplinesController,
} from './admin-disciplines.controller';

import {
  AdminDisciplinesService,
} from './admin-disciplines.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],

  controllers: [
    AdminDisciplinesController,
  ],

  providers: [
    AdminDisciplinesService,
  ],
})
export class AdminDisciplinesModule {}