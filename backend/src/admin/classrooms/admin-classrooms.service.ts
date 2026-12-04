import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
} from '../../generated/prisma/client.js';

import type {
  Classroom,
} from '../../generated/prisma/client.js';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  ClassroomDto,
} from './dto/classroom.dto';

@Injectable()
export class AdminClassroomsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ==========================================
  // Получение всех аудиторий
  // ==========================================

  public async findAll(): Promise<Classroom[]> {
    return this.prisma.classroom.findMany({
      orderBy: [
        { number: 'asc' },
        { id: 'asc' },
      ],
    });
  }

  // ==========================================
  // Получение аудитории по идентификатору
  // ==========================================

  public async findOne(
    id: number,
  ): Promise<Classroom> {
    const classroom =
      await this.prisma.classroom.findUnique({
        where: {
          id,
        },
      });

    if (!classroom) {
      throw new NotFoundException(
        'Аудитория не найдена',
      );
    }

    return classroom;
  }

  // ==========================================
  // Создание аудитории
  // ==========================================

  public async create(
    dto: ClassroomDto,
  ): Promise<Classroom> {
    try {
      return await this.prisma.classroom.create({
        data: {
          number: dto.number,
          name: dto.name,
          capacity: dto.capacity,
          isActive: dto.isActive,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Редактирование аудитории
  // ==========================================

  public async update(
    id: number,
    dto: ClassroomDto,
  ): Promise<Classroom> {
    try {
      return await this.prisma.classroom.update({
        where: {
          id,
        },

        data: {
          number: dto.number,
          name: dto.name,
          capacity: dto.capacity,
          isActive: dto.isActive,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Удаление аудитории
  // ==========================================

  public async remove(
    id: number,
  ): Promise<void> {
    try {
      await this.prisma.classroom.delete({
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
        case 'P2002':
          throw new ConflictException(
            'Аудитория с таким номером уже существует',
          );

        case 'P2003':
          throw new ConflictException(
            'Невозможно удалить аудиторию, поскольку она используется в расписании',
          );

        case 'P2025':
          throw new NotFoundException(
            'Аудитория не найдена',
          );
      }
    }

    throw error;
  }
}
