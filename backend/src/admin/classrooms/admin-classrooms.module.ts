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
  AdminClassroomsController,
} from './admin-classrooms.controller';

import {
  AdminClassroomsService,
} from './admin-classrooms.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],

  controllers: [
    AdminClassroomsController,
  ],

  providers: [
    AdminClassroomsService,
  ],
})
export class AdminClassroomsModule {}
