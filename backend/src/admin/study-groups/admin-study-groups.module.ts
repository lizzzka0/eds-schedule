import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuthModule } from '../../auth/auth.module';
import { AdminStudyGroupsController } from './admin-study-groups.controller';
import { AdminStudyGroupsService } from './admin-study-groups.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AdminStudyGroupsController],
  providers: [AdminStudyGroupsService],
})
export class AdminStudyGroupsModule {}
