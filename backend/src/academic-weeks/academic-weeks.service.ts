import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicWeek } from './entities/academic-week.entity';

@Injectable()
export class AcademicWeeksService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async findAll(): Promise<AcademicWeek[]> {
    const weeks = await this.prisma.academicWeek.findMany({
      include: {
        semester: {
          include: {
            academicYear: true,
          },
        },
        schedules: {
          where: {
            status: 'PUBLISHED',
          },
          select: {
            id: true,
          },
        },
      },

      orderBy: [
        { startDate: 'asc' },
        { id: 'asc' },
      ],
    });

    return weeks.map(
      (week) =>
        new AcademicWeek(
          week.id,
          week.number,
          week.startDate.toISOString().slice(0, 10),
          week.endDate.toISOString().slice(0, 10),
          week.semesterId,
          week.semester.number,
          week.semester.academicYearId,
          week.semester.academicYear.name,
          week.schedules.length > 0,
        ),
    );
  }
}
