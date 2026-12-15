import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../auth/guards/auth.guard';
import { CsrfGuard } from '../../auth/guards/csrf.guard';
import { AdminAcademicPeriodsService } from './admin-academic-periods.service';
import { AcademicYearDto, SemesterDto, AcademicWeekDto, parseRouteId } from './dto/academic-period.dto';
import type { AcademicYear, Semester, AcademicWeek } from '../../generated/prisma/client.js';

@Controller('api/admin')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminAcademicPeriodsController {
  constructor(private readonly service: AdminAcademicPeriodsService) {}

  @Get('academic-years')
  @Header('Cache-Control', 'no-store')
  public async findYears(): Promise<AcademicYear[]> { return this.service.findYears(); }

  @Get('academic-years/:id')
  @Header('Cache-Control', 'no-store')
  public async findYear(@Param('id') id: string): Promise<AcademicYear> { return this.service.findYear(parseRouteId(id)); }

  @Post('academic-years')
  @Header('Cache-Control', 'no-store')
  public async createYear(@Body() body: unknown): Promise<AcademicYear> { return this.service.createYear(AcademicYearDto.from(body)); }

  @Put('academic-years/:id')
  @Header('Cache-Control', 'no-store')
  public async updateYear(@Param('id') id: string, @Body() body: unknown): Promise<AcademicYear> { return this.service.updateYear(parseRouteId(id), AcademicYearDto.from(body)); }

  @Delete('academic-years/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async removeYear(@Param('id') id: string): Promise<void> { await this.service.removeYear(parseRouteId(id)); }

  @Get('semesters')
  @Header('Cache-Control', 'no-store')
  public async findSemesters(): Promise<Semester[]> { return this.service.findSemesters(); }

  @Get('semesters/:id')
  @Header('Cache-Control', 'no-store')
  public async findSemester(@Param('id') id: string): Promise<Semester> { return this.service.findSemester(parseRouteId(id)); }

  @Post('semesters')
  @Header('Cache-Control', 'no-store')
  public async createSemester(@Body() body: unknown): Promise<Semester> { return this.service.createSemester(SemesterDto.from(body)); }

  @Put('semesters/:id')
  @Header('Cache-Control', 'no-store')
  public async updateSemester(@Param('id') id: string, @Body() body: unknown): Promise<Semester> { return this.service.updateSemester(parseRouteId(id), SemesterDto.from(body)); }

  @Delete('semesters/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async removeSemester(@Param('id') id: string): Promise<void> { await this.service.removeSemester(parseRouteId(id)); }

  @Get('academic-weeks')
  @Header('Cache-Control', 'no-store')
  public async findWeeks(): Promise<AcademicWeek[]> { return this.service.findWeeks(); }

  @Get('academic-weeks/:id')
  @Header('Cache-Control', 'no-store')
  public async findWeek(@Param('id') id: string): Promise<AcademicWeek> { return this.service.findWeek(parseRouteId(id)); }

  @Post('academic-weeks')
  @Header('Cache-Control', 'no-store')
  public async createWeek(@Body() body: unknown): Promise<AcademicWeek> { return this.service.createWeek(AcademicWeekDto.from(body)); }

  @Put('academic-weeks/:id')
  @Header('Cache-Control', 'no-store')
  public async updateWeek(@Param('id') id: string, @Body() body: unknown): Promise<AcademicWeek> { return this.service.updateWeek(parseRouteId(id), AcademicWeekDto.from(body)); }

  @Delete('academic-weeks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async removeWeek(@Param('id') id: string): Promise<void> { await this.service.removeWeek(parseRouteId(id)); }
}
