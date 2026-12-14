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
  EducationalProgram,
} from '../../generated/prisma/client.js';

import {
  AuthGuard,
} from '../../auth/guards/auth.guard';

import {
  CsrfGuard,
} from '../../auth/guards/csrf.guard';

import {
  AdminEducationalProgramsService,
} from './admin-educational-programs.service';

import {
  EducationalProgramDto,
} from './dto/educational-program.dto';

@Controller('api/admin/educational-programs')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminEducationalProgramsController {
  constructor(
    private readonly programsService:
      AdminEducationalProgramsService,
  ) {}

  // ==========================================
  // Получение всех образовательных программ
  // ==========================================

  @Get()
  @Header('Cache-Control', 'no-store')
  public async findAll(): Promise<EducationalProgram[]> {
    return this.programsService.findAll();
  }

  // ==========================================
  // Получение одной образовательной программы
  // ==========================================

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  public async findOne(
    @Param('id') id: string,
  ): Promise<EducationalProgram> {
    return this.programsService.findOne(
      this.parseId(id),
    );
  }

  // ==========================================
  // Создание образовательной программы
  // ==========================================

  @Post()
  @Header('Cache-Control', 'no-store')
  public async create(
    @Body() body: unknown,
  ): Promise<EducationalProgram> {
    const dto =
      EducationalProgramDto.from(body);

    return this.programsService.create(dto);
  }

  // ==========================================
  // Редактирование образовательной программы
  // ==========================================

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  public async update(
    @Param('id') id: string,

    @Body() body: unknown,
  ): Promise<EducationalProgram> {
    const programId =
      this.parseId(id);

    const dto =
      EducationalProgramDto.from(body);

    return this.programsService.update(
      programId,
      dto,
    );
  }

  // ==========================================
  // Удаление образовательной программы
  // ==========================================

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async remove(
    @Param('id') id: string,
  ): Promise<void> {
    const programId =
      this.parseId(id);

    await this.programsService.remove(
      programId,
    );
  }

  // ==========================================
  // Проверка идентификатора программы
  // ==========================================

  private parseId(
    value: string,
  ): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(
        'Некорректный идентификатор образовательной программы',
      );
    }

    const id = Number(value);

    if (
      !Number.isSafeInteger(id) ||
      id > 2147483647
    ) {
      throw new BadRequestException(
        'Некорректный идентификатор образовательной программы',
      );
    }

    return id;
  }
}