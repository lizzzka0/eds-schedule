import { Controller, Get } from '@nestjs/common';
import { CatalogsService } from './catalogs.service';
import { StudyGroup } from './entities/study-group.entity';
import { Teacher } from './entities/teacher.entity';
import { Classroom } from './entities/classroom.entity';

@Controller('api')
export class CatalogsController {
  constructor(
    private readonly catalogsService: CatalogsService,
  ) {}

  @Get('study-groups')
  async findStudyGroups(): Promise<StudyGroup[]> {
    return this.catalogsService.findStudyGroups();
  }

  @Get('teachers')
  async findTeachers(): Promise<Teacher[]> {
    return this.catalogsService.findTeachers();
  }

  @Get('classrooms')
  async findClassrooms(): Promise<Classroom[]> {
    return this.catalogsService.findClassrooms();
  }
}
