import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from '@nestjs/common';
import type { GroupAcademicYear } from '../../generated/prisma/client.js';
import { AuthGuard } from '../../auth/guards/auth.guard';
import { CsrfGuard } from '../../auth/guards/csrf.guard';
import { AdminGroupAcademicYearsService } from './admin-group-academic-years.service';
import { GroupAcademicYearDto } from './dto/group-academic-year.dto';

@Controller('api/admin/group-academic-years')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminGroupAcademicYearsController {
  constructor(private readonly service: AdminGroupAcademicYearsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  public async findAll(): Promise<GroupAcademicYear[]> { return this.service.findAll(); }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  public async findOne(@Param('id') id: string): Promise<GroupAcademicYear> { return this.service.findOne(GroupAcademicYearDto.routeId(id)); }

  @Post()
  @Header('Cache-Control', 'no-store')
  public async create(@Body() body: unknown): Promise<GroupAcademicYear> { return this.service.create(GroupAcademicYearDto.from(body)); }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  public async update(@Param('id') id: string, @Body() body: unknown): Promise<GroupAcademicYear> { return this.service.update(GroupAcademicYearDto.routeId(id), GroupAcademicYearDto.from(body)); }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async remove(@Param('id') id: string): Promise<void> { await this.service.remove(GroupAcademicYearDto.routeId(id)); }
}
