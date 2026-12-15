import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuthModule } from '../../auth/auth.module';
import { AdminAcademicPeriodsController } from './admin-academic-periods.controller';
import { AdminAcademicPeriodsService } from './admin-academic-periods.service';

@Module({ imports: [PrismaModule, AuthModule], controllers: [AdminAcademicPeriodsController], providers: [AdminAcademicPeriodsService] })
export class AdminAcademicPeriodsModule {}
