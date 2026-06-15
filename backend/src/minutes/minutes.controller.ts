import { Controller, Post, Get, Body, Param, UseGuards, Query, Req } from '@nestjs/common';
import { MinutesService } from './minutes.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@prisma/client';

@Controller('minutes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MinutesController {
  constructor(private readonly minutesService: MinutesService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY)
  async createMinutes(
    @Req() req: any,
    @Body() dto: {
      title: string;
      type: 'EC' | 'GBM';
      meetingDate: string;
      pdfUrl: string;
      summary: string;
    }
  ) {
    return this.minutesService.createMinutes(req.user, dto);
  }

  @Get()
  async getAllMinutes(@Query('type') type?: string) {
    return this.minutesService.getAllMinutes(type);
  }

  @Get(':id')
  async getMinutesById(@Param('id') id: string) {
    return this.minutesService.getMinutesById(id);
  }
}
