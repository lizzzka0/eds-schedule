import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuthModule } from '../../auth/auth.module';
import { AdminGroupAcademicYearsController } from './admin-group-academic-years.controller';
import { AdminGroupAcademicYearsService } from './admin-group-academic-years.service';

@Module({ imports: [PrismaModule, AuthModule], controllers: [AdminGroupAcademicYearsController], providers: [AdminGroupAcademicYearsService] })
export class AdminGroupAcademicYearsModule {}
