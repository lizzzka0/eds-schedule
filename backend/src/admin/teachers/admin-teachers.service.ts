import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
} from '../../generated/prisma/client.js';

import type {
  Teacher,
} from '../../generated/prisma/client.js';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  TeacherDto,
} from './dto/teacher.dto';

@Injectable()
export class AdminTeachersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ==========================================
  // Получение всех преподавателей
  // ==========================================

  public async findAll(): Promise<Teacher[]> {
    return this.prisma.teacher.findMany({
      orderBy: [
        { lastName: 'asc' },
        { firstName: 'asc' },
        { middleName: 'asc' },
        { id: 'asc' },
      ],
    });
  }

  // ==========================================
  // Получение преподавателя по идентификатору
  // ==========================================

  public async findOne(
    id: number,
  ): Promise<Teacher> {
    const teacher =
      await this.prisma.teacher.findUnique({
        where: {
          id,
        },
      });

    if (!teacher) {
      throw new NotFoundException(
        'Преподаватель не найден',
      );
    }

    return teacher;
  }

  // ==========================================
  // Создание преподавателя
  // ==========================================

  public async create(
    dto: TeacherDto,
  ): Promise<Teacher> {
    try {
      return await this.prisma.teacher.create({
        data: {
          lastName: dto.lastName,
          firstName: dto.firstName,
          middleName: dto.middleName,
          title: dto.title,
          isActive: dto.isActive,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Редактирование преподавателя
  // ==========================================

  public async update(
    id: number,
    dto: TeacherDto,
  ): Promise<Teacher> {
    try {
      return await this.prisma.teacher.update({
        where: {
          id,
        },

        data: {
          lastName: dto.lastName,
          firstName: dto.firstName,
          middleName: dto.middleName,
          title: dto.title,
          isActive: dto.isActive,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Удаление преподавателя
  // ==========================================

  public async remove(
    id: number,
  ): Promise<void> {
    try {
      await this.prisma.teacher.delete({
        where: {
          id,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Обработка ошибок базы данных
  // ==========================================

  private handleWriteError(
    error: unknown,
  ): never {
    if (
      error instanceof
      Prisma.PrismaClientKnownRequestError
    ) {
      switch (error.code) {
        case 'P2003':
          throw new ConflictException(
            'Невозможно удалить преподавателя, поскольку он используется в расписании',
          );

        case 'P2025':
          throw new NotFoundException(
            'Преподаватель не найден',
          );
      }
    }

    throw error;
  }
}