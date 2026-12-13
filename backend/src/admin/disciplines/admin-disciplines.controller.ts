import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import type {
  Discipline,
} from '../../generated/prisma/client.js';

import {
  AuthGuard,
} from '../../auth/guards/auth.guard';

import {
  CsrfGuard,
} from '../../auth/guards/csrf.guard';

import {
  AdminDisciplinesService,
} from './admin-disciplines.service';

import {
  DisciplineDto,
} from './dto/discipline.dto';

@Controller('api/admin/disciplines')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminDisciplinesController {
  constructor(
    private readonly disciplinesService:
      AdminDisciplinesService,
  ) {}

  // Получение всех дисциплин

  @Get()
  @Header('Cache-Control', 'no-store')
  public async findAll(): Promise<Discipline[]> {
    return this.disciplinesService.findAll();
  }

  // Получение одной дисциплины

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  public async findOne(
    @Param('id') id: string,
  ): Promise<Discipline> {
    return this.disciplinesService.findOne(
      this.parseId(id),
    );
  }

  // Создание дисциплины

  @Post()
  @Header('Cache-Control', 'no-store')
  public async create(
    @Body() body: unknown,
  ): Promise<Discipline> {
    const dto = DisciplineDto.from(body);

    return this.disciplinesService.create(dto);
  }

  // Редактирование дисциплины

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  public async update(
    @Param('id') id: string,

    @Body() body: unknown,
  ): Promise<Discipline> {
    const disciplineId = this.parseId(id);

    const dto = DisciplineDto.from(body);

    return this.disciplinesService.update(
      disciplineId,
      dto,
    );
  }

  // Удаление дисциплины

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async remove(
    @Param('id') id: string,
  ): Promise<void> {
    const disciplineId = this.parseId(id);

    await this.disciplinesService.remove(
      disciplineId,
    );
  }

  // Проверка идентификатора

  private parseId(
    value: string,
  ): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(
        'Некорректный идентификатор дисциплины',
      );
    }

    const id = Number(value);

    if (
      !Number.isSafeInteger(id) ||
      id > 2147483647
    ) {
      throw new BadRequestException(
        'Некорректный идентификатор дисциплины',
      );
    }

    return id;
  }
}