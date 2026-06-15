import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { MarketplaceRepository, UserRepository, ListingDetails } from '../database/database.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { MarketplaceListing, Bid, ParkingRental, AdBoard, User, ListingStatus, ListingType, BidStatus } from '@prisma/client';

@Injectable()
export class MarketplaceService {
  constructor(
    private readonly marketplaceRepo: MarketplaceRepository,
    private readonly userRepo: UserRepository,
    private readonly notificationsService: NotificationsService
  ) {}

  async createListing(
    seller: User,
    dto: {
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
  ): Promise<MarketplaceListing> {
    if (dto.images.length < 2) {
      throw new BadRequestException('At least 2 photos are required for listing');
    }

    const expiredAt = new Date(Date.now() + (dto.durationDays || 30) * 24 * 60 * 60 * 1000);

    return this.marketplaceRepo.createListing({
      title: dto.title,
      description: dto.description,
      type: dto.type,
      minPrice: dto.minPrice,
      minIncrement: dto.minIncrement || 1000,
      deposit: dto.deposit || null,
      durationDays: dto.durationDays || 30,
      listedById: seller.id,
      status: ListingStatus.PENDING,
      specs: dto.specs,
      images: dto.images,
      expiredAt
    });
  }

  async approveListing(admin: User, listingId: string, status: ListingStatus): Promise<MarketplaceListing> {
    const listing = await this.marketplaceRepo.findListingById(listingId);
    if (!listing) throw new NotFoundException('Listing not found');

    const updated = await this.marketplaceRepo.updateListing(listingId, {
      status,
      approvedById: admin.id
    });

    const seller = await this.userRepo.findById(listing.listedById);
    if (seller && seller.telegramChatId) {
      const state = status === ListingStatus.ACTIVE ? 'APPROVED' : 'REJECTED';
      await this.notificationsService.sendTelegramMessage(
        seller.telegramChatId,
        `🏠 <b>Listing Status Updated</b>\n\nYour listing <b>"${listing.title}"</b> has been <b>${state}</b> by the admin.`
      );
    }

    return updated;
  }

  async placeBid(
    bidder: User,
    listingId: string,
    dto: { amount: number; remarks?: string }
  ): Promise<Bid> {
    const listing = await this.marketplaceRepo.findListingById(listingId);
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.status !== ListingStatus.ACTIVE) throw new BadRequestException('Listing is not active');
    if (dto.amount < listing.minPrice) throw new BadRequestException(`Bid must be at least the asking price of ₹${listing.minPrice}`);

    const activeBids = await this.marketplaceRepo.findBidsForListing(listingId);
    const highestBidAmount = activeBids.length > 0 ? activeBids[0].amount : listing.minPrice;
    
    if (activeBids.length > 0 && dto.amount <= highestBidAmount) {
      throw new BadRequestException(`Bid must be higher than the current highest bid of ₹${highestBidAmount}`);
    }

    const increment = dto.amount - highestBidAmount;
    if (activeBids.length > 0 && increment < listing.minIncrement) {
      throw new BadRequestException(`Bid increment must be at least ₹${listing.minIncrement}`);
    }

    const bid = await this.marketplaceRepo.createBid({
      listingId,
      bidderId: bidder.id,
      amount: dto.amount,
      status: BidStatus.PLACED,
      remarks: dto.remarks || ''
    });

    const seller = await this.userRepo.findById(listing.listedById);
    if (seller && seller.telegramChatId) {
      await this.notificationsService.sendTelegramMessage(
        seller.telegramChatId,
        `📈 <b>New Bid Placed!</b>\n\nListing: "${listing.title}"\nBidder: ${bidder.name}\nAmount: ₹<b>${dto.amount.toLocaleString()}</b>`
      );
    }

    return bid;
  }

  async acceptBid(seller: User, bidId: string): Promise<Bid> {
    const listings = await this.marketplaceRepo.findAllListings();
    let targetListing: ListingDetails | null = null;
    let targetBid: Bid | null = null;

    for (const ls of listings) {
      const fullListing = await this.marketplaceRepo.findListingById(ls.id);
      if (fullListing) {
        const found = fullListing.bids.find(b => b.id === bidId);
        if (found) {
          targetListing = fullListing;
          targetBid = found;
          break;
        }
      }
    }

    if (!targetListing || !targetBid) throw new NotFoundException('Bid not found');
    if (targetListing.listedById !== seller.id) throw new BadRequestException('You do not own this listing');

    await this.marketplaceRepo.updateBid(bidId, { status: BidStatus.ACCEPTED });
    await this.marketplaceRepo.updateListing(targetListing.id, { status: ListingStatus.ACCEPTED });

    const otherBids = targetListing.bids.filter(b => b.id !== bidId);
    for (const ob of otherBids) {
      await this.marketplaceRepo.updateBid(ob.id, { status: BidStatus.REJECTED });
    }

    const buyer = await this.userRepo.findById(targetBid.bidderId);
    if (buyer && buyer.telegramChatId) {
      await this.notificationsService.sendTelegramMessage(
        buyer.telegramChatId,
        `🎉 <b>Congratulations!</b>\n\nYour bid of ₹<b>${targetBid.amount.toLocaleString()}</b> for <b>"${targetListing.title}"</b> has been ACCEPTED by the seller!\n\nRegistration Desk Support: 📞 [Configured Phone]`
      );
    }

    return { ...targetBid, status: BidStatus.ACCEPTED } as Bid;
  }

  async createParkingSlot(
    owner: User,
    dto: { slotDetails: string; flatId: string; monthlyRent: number }
  ): Promise<ParkingRental> {
    return this.marketplaceRepo.createParking({
      slotDetails: dto.slotDetails,
      ownerId: owner.id,
      flatId: dto.flatId,
      monthlyRent: dto.monthlyRent,
      status: 'AVAILABLE'
    });
  }

  async rentParkingSlot(renter: User, slotId: string): Promise<ParkingRental> {
    const slot = await this.marketplaceRepo.findParkingById(slotId);
    if (!slot) throw new NotFoundException('Parking slot not found');
    if (slot.status !== 'AVAILABLE') throw new BadRequestException('Slot is not available');

    return this.marketplaceRepo.updateParking(slotId, {
      renterId: renter.id,
      status: 'RENTED'
    });
  }

  async createAd(
    user: User,
    dto: { title: string; description: string; imageUrl?: string; durationDays?: number }
  ): Promise<AdBoard> {
    const expiredAt = new Date(Date.now() + (dto.durationDays || 15) * 24 * 60 * 60 * 1000);
    return this.marketplaceRepo.createAd({
      title: dto.title,
      description: dto.description,
      imageUrl: dto.imageUrl || null,
      postedById: user.id,
      expiredAt
    });
  }

  async getListings(filters?: any): Promise<MarketplaceListing[]> {
    return this.marketplaceRepo.findAllListings(filters);
  }

  async getListingDetails(id: string): Promise<MarketplaceListing> {
    const listing = await this.marketplaceRepo.findListingById(id);
    if (!listing) throw new NotFoundException('Listing not found');
    return listing;
  }

  async getParkingSlots(filters?: any): Promise<ParkingRental[]> {
    return this.marketplaceRepo.findAllParking(filters);
  }

  async getAds(filters?: any): Promise<AdBoard[]> {
    return this.marketplaceRepo.findAllAds(filters);
  }
}
