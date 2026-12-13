import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
} from '../../generated/prisma/client.js';

import type {
  Discipline,
} from '../../generated/prisma/client.js';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  DisciplineDto,
} from './dto/discipline.dto';

@Injectable()
export class AdminDisciplinesService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ==========================================
  // Получение всех дисциплин
  // ==========================================

  public async findAll(): Promise<Discipline[]> {
    return this.prisma.discipline.findMany({
      orderBy: [
        { name: 'asc' },
        { id: 'asc' },
      ],
    });
  }

  // ==========================================
  // Получение дисциплины по идентификатору
  // ==========================================

  public async findOne(
    id: number,
  ): Promise<Discipline> {
    const discipline =
      await this.prisma.discipline.findUnique({
        where: {
          id,
        },
      });

    if (!discipline) {
      throw new NotFoundException(
        'Дисциплина не найдена',
      );
    }

    return discipline;
  }

  // ==========================================
  // Создание дисциплины
  // ==========================================

  public async create(
    dto: DisciplineDto,
  ): Promise<Discipline> {
    try {
      return await this.prisma.discipline.create({
        data: {
          name: dto.name,
          shortName: dto.shortName,
          isActive: dto.isActive,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Редактирование дисциплины
  // ==========================================

  public async update(
    id: number,
    dto: DisciplineDto,
  ): Promise<Discipline> {
    try {
      return await this.prisma.discipline.update({
        where: {
          id,
        },

        data: {
          name: dto.name,
          shortName: dto.shortName,
          isActive: dto.isActive,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Удаление дисциплины
  // ==========================================

  public async remove(
    id: number,
  ): Promise<void> {
    try {
      await this.prisma.discipline.delete({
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
            'Дисциплина с таким наименованием уже существует',
          );

        case 'P2003':
          throw new ConflictException(
            'Невозможно удалить дисциплину, поскольку она используется в расписании',
          );

        case 'P2025':
          throw new NotFoundException(
            'Дисциплина не найдена',
          );
      }
    }

    throw error;
  }
}