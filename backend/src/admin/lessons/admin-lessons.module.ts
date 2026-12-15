import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { AdminLessonsController } from './admin-lessons.controller';
import { AdminLessonsService } from './admin-lessons.service';
@Module({ imports: [AuthModule, PrismaModule], controllers: [AdminLessonsController], providers: [AdminLessonsService] })
export class AdminLessonsModule {}
