import { Controller, Post, Get, Body, Param, UseGuards, Query, Req } from '@nestjs/common';
import { MarketplaceService } from './marketplace.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role, ListingStatus, ListingType } from '@prisma/client';

@Controller('marketplace')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Post('listings')
  async createListing(
    @Req() req: any,
    @Body() dto: {
      title: string;
      description: string;
      type: ListingType;
      minPrice: number;
      minIncrement?: number;
      deposit?: number;
      durationDays?: number;
      specs: any;
      images: string[];
    }
  ) {
    return this.marketplaceService.createListing(req.user, dto);
  }

  @Get('listings')
  async getListings(
    @Query('type') type?: ListingType,
    @Query('status') status?: ListingStatus,
    @Query('listedById') listedById?: string
  ) {
    const filters: any = {};
    if (type) filters.type = type;
    if (status) filters.status = status;
    if (listedById) filters.listedById = listedById;

    return this.marketplaceService.getListings(filters);
  }

  @Get('listings/:id')
  async getListingDetails(@Param('id') id: string) {
    return this.marketplaceService.getListingDetails(id);
  }

  @Post('listings/:id/approve')
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY)
  async approveListing(
    @Req() req: any,
    @Param('id') id: string,
    @Body('status') status: ListingStatus
  ) {
    return this.marketplaceService.approveListing(req.user, id, status);
  }

  @Post('listings/:id/bid')
  async placeBid(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: { amount: number; remarks?: string }
  ) {
    return this.marketplaceService.placeBid(req.user, id, dto);
  }

  @Post('bids/:id/accept')
  async acceptBid(
    @Req() req: any,
    @Param('id') id: string
  ) {
    return this.marketplaceService.acceptBid(req.user, id);
  }

  @Post('parking')
  async createParkingSlot(
    @Req() req: any,
    @Body() dto: { slotDetails: string; flatId: string; monthlyRent: number }
  ) {
    return this.marketplaceService.createParkingSlot(req.user, dto);
  }

  @Post('parking/:id/rent')
  async rentParkingSlot(
    @Req() req: any,
    @Param('id') id: string
  ) {
    return this.marketplaceService.rentParkingSlot(req.user, id);
  }

  @Get('parking')
  async getParkingSlots(
    @Query('status') status?: string,
    @Query('ownerId') ownerId?: string
  ) {
    const filters: any = {};
    if (status) filters.status = status;
    if (ownerId) filters.ownerId = ownerId;

    return this.marketplaceService.getParkingSlots(filters);
  }

  @Post('ads')
  async createAd(
    @Req() req: any,
    @Body() dto: { title: string; description: string; imageUrl?: string; durationDays?: number }
  ) {
    return this.marketplaceService.createAd(req.user, dto);
  }

  @Get('ads')
  async getAds() {
    return this.marketplaceService.getAds();
  }
}
