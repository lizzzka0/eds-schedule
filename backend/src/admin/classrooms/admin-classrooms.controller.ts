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
  Classroom,
} from '../../generated/prisma/client.js';

import {
  AuthGuard,
} from '../../auth/guards/auth.guard';

import {
  CsrfGuard,
} from '../../auth/guards/csrf.guard';

import {
  AdminClassroomsService,
} from './admin-classrooms.service';

import {
  ClassroomDto,
} from './dto/classroom.dto';

@Controller('api/admin/classrooms')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminClassroomsController {
  constructor(
    private readonly classroomsService:
      AdminClassroomsService,
  ) {}

  // Получение всех аудиторий

  @Get()
  @Header('Cache-Control', 'no-store')
  public async findAll(): Promise<Classroom[]> {
    return this.classroomsService.findAll();
  }

  // Получение одной аудитории

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  public async findOne(
    @Param('id') id: string,
  ): Promise<Classroom> {
    return this.classroomsService.findOne(
      this.parseId(id),
    );
  }

  // Создание аудитории

  @Post()
  @Header('Cache-Control', 'no-store')
  public async create(
    @Body() body: unknown,
  ): Promise<Classroom> {
    const dto = ClassroomDto.from(body);

    return this.classroomsService.create(dto);
  }

  // Редактирование аудитории

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  public async update(
    @Param('id') id: string,

    @Body() body: unknown,
  ): Promise<Classroom> {
    const classroomId = this.parseId(id);

    const dto = ClassroomDto.from(body);

    return this.classroomsService.update(
      classroomId,
      dto,
    );
  }

  // Удаление аудитории

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async remove(
    @Param('id') id: string,
  ): Promise<void> {
    const classroomId = this.parseId(id);

    await this.classroomsService.remove(
      classroomId,
    );
  }

  // Проверка идентификатора

  private parseId(
    value: string,
  ): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(
        'Некорректный идентификатор аудитории',
      );
    }

    const id = Number(value);

    if (
      !Number.isSafeInteger(id) ||
      id > 2147483647
    ) {
      throw new BadRequestException(
        'Некорректный идентификатор аудитории',
      );
    }

    return id;
  }
}
