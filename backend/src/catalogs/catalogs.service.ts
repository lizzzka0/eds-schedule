import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StudyGroup } from './entities/study-group.entity';
import { Teacher } from './entities/teacher.entity';
import { Classroom } from './entities/classroom.entity';

@Injectable()
export class CatalogsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Получение учебных групп
  async findStudyGroups(): Promise<StudyGroup[]> {
    const groups = await this.prisma.studyGroup.findMany({
      where: {
        isActive: true,
      },

      include: {
        program: true,
      },

      orderBy: [
        { name: 'asc' },
        { id: 'asc' },
      ],
    });

    return groups.map(
      (group) =>
        new StudyGroup(
          group.id,
          group.name,
          group.programId,
          group.program.name,
          group.studyForm,
        ),
    );
  }

  // Получение преподавателей
  async findTeachers(): Promise<Teacher[]> {
    const teachers = await this.prisma.teacher.findMany({
      where: {
        isActive: true,
      },

      orderBy: [
        { lastName: 'asc' },
        { firstName: 'asc' },
        { middleName: 'asc' },
        { id: 'asc' },
      ],
    });

    return teachers.map((teacher) => {
      const fullName = [
        teacher.lastName,
        teacher.firstName,
        teacher.middleName,
      ]
        .filter(Boolean)
        .join(' ');

      return new Teacher(
        teacher.id,
        teacher.lastName,
        teacher.firstName,
        teacher.middleName,
        fullName,
        teacher.title,
      );
    });
  }

  // Получение аудиторий
  async findClassrooms(): Promise<Classroom[]> {
    const classrooms = await this.prisma.classroom.findMany({
      where: {
        isActive: true,
      },

      orderBy: [
        { number: 'asc' },
        { id: 'asc' },
      ],
    });

    return classrooms.map(
      (classroom) =>
        new Classroom(
          classroom.id,
          classroom.number,
          classroom.name,
          classroom.capacity,
        ),
    );
  }
}
