import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { AdminSchedulesController } from './admin-schedules.controller';
import { AdminSchedulesService } from './admin-schedules.service';

@Module({ imports: [PrismaModule, AuthModule], controllers: [AdminSchedulesController], providers: [AdminSchedulesService] })
export class AdminSchedulesModule {}
