import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Role } from '@prisma/client';

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('incidents')
  async getIncidentReport(
    @Req() req: any,
    @Query('block') block?: string,
    @Query('category') category?: string,
    @Query('priority') priority?: string
  ) {
    const filters: any = {};
    if (category) filters.category = category;
    if (priority) filters.priority = priority;
    return this.reportsService.getIncidentReport(req.user, { ...filters, block });
  }

  @Get('payments')
  async getPaymentReport(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('flatId') flatId?: string
  ) {
    const filters: any = {};
    if (status) filters.status = status;
    if (type) filters.type = type;
    if (flatId) filters.flatId = flatId;
    return this.reportsService.getPaymentReport(req.user, filters);
  }

  @Get('marketplace')
  async getMarketplaceReport(
    @Req() req: any,
    @Query('type') type?: string,
    @Query('status') status?: string
  ) {
    const filters: any = {};
    if (type) filters.type = type;
    if (status) filters.status = status;
    return this.reportsService.getMarketplaceReport(req.user, filters);
  }

  @Get('broadcasts')
  async getBroadcastReport(@Req() req: any) {
    return this.reportsService.getBroadcastReport(req.user, {});
  }

  @Get('residents')
  async getResidentReport(
    @Req() req: any,
    @Query('role') role?: Role,
    @Query('status') status?: string
  ) {
    const filters: any = {};
    if (role) filters.role = role;
    if (status) filters.status = status;
    return this.reportsService.getResidentReport(req.user, filters);
  }
}
