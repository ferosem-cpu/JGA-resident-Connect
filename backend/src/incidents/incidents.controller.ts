import { Controller, Post, Get, Put, Body, Param, UseGuards, Query, Req } from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role, IncidentPriority, IncidentStatus } from '@prisma/client';

@Controller('incidents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @Post()
  async createIncident(
    @Req() req: any,
    @Body() dto: {
      title: string;
      description: string;
      category: string;
      priority: IncidentPriority;
      flatId?: string;
      beforeImage?: string;
    }
  ) {
    return this.incidentsService.createIncident(req.user, dto);
  }

  @Get()
  async getIncidents(
    @Query('priority') priority?: IncidentPriority,
    @Query('status') status?: IncidentStatus,
    @Query('category') category?: string,
    @Query('flatId') flatId?: string
  ) {
    const filters: any = {};
    if (priority) filters.priority = priority;
    if (status) filters.status = status;
    if (category) filters.category = category;
    if (flatId) filters.flatId = flatId;

    return this.incidentsService.getIncidents(filters);
  }

  @Get(':id')
  async getIncidentDetails(@Param('id') id: string) {
    return this.incidentsService.getIncidentDetails(id);
  }

  @Post(':id/approve')
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY, Role.BLOCK_REP)
  async approveIncident(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: { status: 'APPROVED' | 'REJECTED'; remarks?: string }
  ) {
    return this.incidentsService.approveIncident(req.user, id, dto);
  }

  @Post(':id/status')
  @Roles(Role.SUPER_ADMIN, Role.MAINTENANCE, Role.PRESIDENT, Role.SECRETARY)
  async updateStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: { status: IncidentStatus; notes?: string; afterImage?: string }
  ) {
    return this.incidentsService.updateStatus(req.user, id, dto);
  }

  @Post(':id/rate')
  async rateResolution(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: { rating: number; comment?: string }
  ) {
    return this.incidentsService.rateResolution(req.user, id, dto);
  }

  @Post(':id/reopen')
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY)
  async reopenIncident(
    @Req() req: any,
    @Param('id') id: string
  ) {
    return this.incidentsService.reopenIncident(req.user, id);
  }
}
