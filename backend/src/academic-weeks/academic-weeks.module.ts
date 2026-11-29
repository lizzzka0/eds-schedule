import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AcademicWeeksController } from './academic-weeks.controller';
import { AcademicWeeksService } from './academic-weeks.service';

@Module({
  imports: [PrismaModule],
  controllers: [AcademicWeeksController],
  providers: [AcademicWeeksService],
})
export class AcademicWeeksModule {}
