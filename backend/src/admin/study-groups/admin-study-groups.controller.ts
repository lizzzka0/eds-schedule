import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from '@nestjs/common';
import type { StudyGroup, Subgroup } from '../../generated/prisma/client.js';
import { AuthGuard } from '../../auth/guards/auth.guard';
import { CsrfGuard } from '../../auth/guards/csrf.guard';
import { AdminStudyGroupsService } from './admin-study-groups.service';
import { parseRouteId, StudyGroupDto, SubgroupDto } from './dto/study-group.dto';

@Controller('api/admin')
@UseGuards(AuthGuard, CsrfGuard)
export class AdminStudyGroupsController {
  constructor(private readonly service: AdminStudyGroupsService) {}

  @Get('study-groups')
  @Header('Cache-Control', 'no-store')
  public async findGroups(): Promise<StudyGroup[]> { return this.service.findGroups(); }

  @Get('study-groups/:id')
  @Header('Cache-Control', 'no-store')
  public async findGroup(@Param('id') id: string): Promise<StudyGroup> { return this.service.findGroup(parseRouteId(id)); }

  @Post('study-groups')
  @Header('Cache-Control', 'no-store')
  public async createGroup(@Body() body: unknown): Promise<StudyGroup> { return this.service.createGroup(StudyGroupDto.from(body)); }

  @Put('study-groups/:id')
  @Header('Cache-Control', 'no-store')
  public async updateGroup(@Param('id') id: string, @Body() body: unknown): Promise<StudyGroup> {
    return this.service.updateGroup(parseRouteId(id), StudyGroupDto.from(body));
  }

  @Delete('study-groups/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async removeGroup(@Param('id') id: string): Promise<void> { await this.service.removeGroup(parseRouteId(id)); }

  @Get('subgroups')
  @Header('Cache-Control', 'no-store')
  public async findSubgroups(): Promise<Subgroup[]> { return this.service.findSubgroups(); }

  @Get('subgroups/:id')
  @Header('Cache-Control', 'no-store')
  public async findSubgroup(@Param('id') id: string): Promise<Subgroup> { return this.service.findSubgroup(parseRouteId(id)); }

  @Post('subgroups')
  @Header('Cache-Control', 'no-store')
  public async createSubgroup(@Body() body: unknown): Promise<Subgroup> { return this.service.createSubgroup(SubgroupDto.from(body)); }

  @Put('subgroups/:id')
  @Header('Cache-Control', 'no-store')
  public async updateSubgroup(@Param('id') id: string, @Body() body: unknown): Promise<Subgroup> {
    return this.service.updateSubgroup(parseRouteId(id), SubgroupDto.from(body));
  }

  @Delete('subgroups/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async removeSubgroup(@Param('id') id: string): Promise<void> { await this.service.removeSubgroup(parseRouteId(id)); }
}
