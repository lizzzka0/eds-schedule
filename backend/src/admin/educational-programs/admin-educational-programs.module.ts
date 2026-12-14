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
  AdminEducationalProgramsController,
} from './admin-educational-programs.controller';

import {
  AdminEducationalProgramsService,
} from './admin-educational-programs.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],

  controllers: [
    AdminEducationalProgramsController,
  ],

  providers: [
    AdminEducationalProgramsService,
  ],
})
export class AdminEducationalProgramsModule {}