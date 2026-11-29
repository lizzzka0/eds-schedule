import { Controller, Get } from '@nestjs/common';
import { AcademicWeeksService } from './academic-weeks.service';
import { AcademicWeek } from './entities/academic-week.entity';

@Controller('api/academic-weeks')
export class AcademicWeeksController {
  constructor(
    private readonly academicWeeksService: AcademicWeeksService,
  ) {}

  @Get()
  async findAll(): Promise<AcademicWeek[]> {
    return this.academicWeeksService.findAll();
  }
}
