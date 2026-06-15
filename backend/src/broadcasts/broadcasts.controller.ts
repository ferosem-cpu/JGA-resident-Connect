import { Controller, Post, Get, Body, Param, UseGuards, Query, Req } from '@nestjs/common';
import { BroadcastsService } from './broadcasts.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@prisma/client';

@Controller('broadcasts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BroadcastsController {
  constructor(private readonly broadcastsService: BroadcastsService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY, Role.BLOCK_REP)
  async createBroadcast(
    @Req() req: any,
    @Body() dto: {
      title: string;
      message: string;
      audienceType: 'ALL' | 'BLOCK' | 'FLAT' | 'ROLE';
      targetBlock?: string;
      targetFlat?: string;
      targetRole?: Role;
      channels: string[];
      attachmentUrl?: string;
    }
  ) {
    return this.broadcastsService.createBroadcast(req.user, dto);
  }

  @Get()
  async getBroadcasts() {
    return this.broadcastsService.getBroadcasts();
  }

  @Get(':id')
  async getBroadcastDetails(@Param('id') id: string) {
    return this.broadcastsService.getBroadcastDetails(id);
  }

  @Post(':id/resend')
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY)
  async resendToFailed(@Param('id') id: string) {
    return this.broadcastsService.resendToFailed(id);
  }
}
