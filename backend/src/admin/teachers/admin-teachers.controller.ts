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
  Teacher,
} from '../../generated/prisma/client.js';

import {
  AuthGuard,
} from '../../auth/guards/auth.guard';

import {
  CsrfGuard,
} from '../../auth/guards/csrf.guard';

import {
  AdminTeachersService,
} from './admin-teachers.service';

import {
  TeacherDto,
} from './dto/teacher.dto';

@Controller('api/admin/teachers')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminTeachersController {
  constructor(
    private readonly teachersService:
      AdminTeachersService,
  ) {}

  // ==========================================
  // Получение всех преподавателей
  // ==========================================

  @Get()
  @Header('Cache-Control', 'no-store')
  public async findAll(): Promise<Teacher[]> {
    return this.teachersService.findAll();
  }

  // ==========================================
  // Получение одного преподавателя
  // ==========================================

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  public async findOne(
    @Param('id') id: string,
  ): Promise<Teacher> {
    return this.teachersService.findOne(
      this.parseId(id),
    );
  }

  // ==========================================
  // Создание преподавателя
  // ==========================================

  @Post()
  @Header('Cache-Control', 'no-store')
  public async create(
    @Body() body: unknown,
  ): Promise<Teacher> {
    const dto = TeacherDto.from(body);

    return this.teachersService.create(dto);
  }

  // ==========================================
  // Редактирование преподавателя
  // ==========================================

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  public async update(
    @Param('id') id: string,

    @Body() body: unknown,
  ): Promise<Teacher> {
    const teacherId = this.parseId(id);

    const dto = TeacherDto.from(body);

    return this.teachersService.update(
      teacherId,
      dto,
    );
  }

  // ==========================================
  // Удаление преподавателя
  // ==========================================

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async remove(
    @Param('id') id: string,
  ): Promise<void> {
    const teacherId = this.parseId(id);

    await this.teachersService.remove(
      teacherId,
    );
  }

  // ==========================================
  // Проверка идентификатора преподавателя
  // ==========================================

  private parseId(
    value: string,
  ): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(
        'Некорректный идентификатор преподавателя',
      );
    }

    const id = Number(value);

    if (
      !Number.isSafeInteger(id) ||
      id > 2147483647
    ) {
      throw new BadRequestException(
        'Некорректный идентификатор преподавателя',
      );
    }

    return id;
  }
}