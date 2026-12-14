import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
} from '../../generated/prisma/client.js';

import type {
  EducationalProgram,
} from '../../generated/prisma/client.js';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  EducationalProgramDto,
} from './dto/educational-program.dto';

@Injectable()
export class AdminEducationalProgramsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ==========================================
  // Получение всех образовательных программ
  // ==========================================

  public async findAll(): Promise<EducationalProgram[]> {
    return this.prisma.educationalProgram.findMany({
      orderBy: [
        { name: 'asc' },
        { id: 'asc' },
      ],
    });
  }

  // ==========================================
  // Получение одной образовательной программы
  // ==========================================

  public async findOne(
    id: number,
  ): Promise<EducationalProgram> {
    const program =
      await this.prisma.educationalProgram.findUnique({
        where: {
          id,
        },
      });

    if (!program) {
      throw new NotFoundException(
        'Образовательная программа не найдена',
      );
    }

    return program;
  }

  // ==========================================
  // Создание образовательной программы
  // ==========================================

  public async create(
    dto: EducationalProgramDto,
  ): Promise<EducationalProgram> {
    try {
      return await this.prisma.educationalProgram.create({
        data: {
          name: dto.name,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Редактирование образовательной программы
  // ==========================================

  public async update(
    id: number,
    dto: EducationalProgramDto,
  ): Promise<EducationalProgram> {
    try {
      return await this.prisma.educationalProgram.update({
        where: {
          id,
        },

        data: {
          name: dto.name,
        },
      });
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  // ==========================================
  // Удаление образовательной программы
  // ==========================================

  public async remove(
    id: number,
  ): Promise<void> {
    try {
      await this.prisma.educationalProgram.delete({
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
            'Образовательная программа с таким наименованием уже существует',
          );

        case 'P2003':
          throw new ConflictException(
            'Невозможно удалить образовательную программу, поскольку с ней связаны учебные группы',
          );

        case 'P2025':
          throw new NotFoundException(
            'Образовательная программа не найдена',
          );
      }
    }

    throw error;
  }
}