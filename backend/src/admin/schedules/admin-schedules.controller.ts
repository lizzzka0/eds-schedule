import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../auth/guards/auth.guard';
import type { AuthenticatedRequest } from '../../auth/guards/auth.guard';
import { CsrfGuard } from '../../auth/guards/csrf.guard';
import { AdminSchedulesService } from './admin-schedules.service';
import type { ScheduleSummary, ScheduleDetail } from './admin-schedules.service';
import { AdminScheduleDto } from './dto/admin-schedule.dto';

@Controller('api/admin/schedules')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminSchedulesController {
  constructor(private readonly service: AdminSchedulesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  public async findAll(@Query('academicWeekId') academicWeekId: unknown): Promise<ScheduleSummary[]> {
    return this.service.findAll(AdminScheduleDto.parseId(academicWeekId));
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  public async findOne(@Param('id') id: string): Promise<ScheduleDetail> {
    return this.service.findOne(AdminScheduleDto.parseId(id));
  }

  @Delete('week/:academicWeekId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async clearPastWeek(@Param('academicWeekId') academicWeekId: string): Promise<void> {
    await this.service.clearPastWeek(AdminScheduleDto.parseId(academicWeekId));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async removeDraft(@Param('id') id: string): Promise<void> {
    await this.service.removeDraft(AdminScheduleDto.parseId(id));
  }

  @Post('copy/:sourceWeekId/:targetWeekId')
  @Header('Cache-Control', 'no-store')
  public async copyWeek(@Param('sourceWeekId') sourceWeekId: string, @Param('targetWeekId') targetWeekId: string, @Req() request: AuthenticatedRequest): Promise<ScheduleSummary> {
    return this.service.copyWeek(AdminScheduleDto.parseId(sourceWeekId), AdminScheduleDto.parseId(targetWeekId), request.authUser.id);
  }

  @Post(':id/publish')
  @Header('Cache-Control', 'no-store')
  public async publish(@Param('id') id: string, @Req() request: AuthenticatedRequest): Promise<ScheduleSummary> {
    return this.service.publish(AdminScheduleDto.parseId(id), request.authUser.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  public async create(@Body() body: unknown, @Req() request: AuthenticatedRequest): Promise<ScheduleSummary> {
    return this.service.create(AdminScheduleDto.from(body), request.authUser.id);
  }
}
