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
  AdminTeachersController,
} from './admin-teachers.controller';

import {
  AdminTeachersService,
} from './admin-teachers.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],

  controllers: [
    AdminTeachersController,
  ],

  providers: [
    AdminTeachersService,
  ],
})
export class AdminTeachersModule {}