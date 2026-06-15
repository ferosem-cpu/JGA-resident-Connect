import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import {
  UserRepository, FlatRepository, IncidentRepository,
  PaymentRepository, MarketplaceRepository, BroadcastRepository, MeetingMinutesRepository,
  UserWithFlats, FlatWithOwnerTenant, IncidentDetails, PaymentDetails, PaymentBasic, BookingDetails, ListingDetails, ListingBasic, ParkingDetails, AdDetails, BroadcastDetails, BroadcastBasic
} from './database.interface';
import { 
  User, Flat, Incident, IncidentApproval, IncidentNote, 
  Payment, ClubhouseBooking, Broadcast, BroadcastDelivery, 
  MarketplaceListing, Bid, ParkingRental, AdBoard, MeetingMinutes
} from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      datasources: {
        db: {
          url: process.env.DATABASE_URL || 'postgresql://dummy:dummy@localhost:5432/dummy',
        },
      },
    });
  }

  async onModuleInit() {
    if (process.env.DATABASE_URL) {
      try {
        await this.$connect();
      } catch (err) {
        console.error('Failed to connect to PostgreSQL database:', err);
      }
    }
  }

  async onModuleDestroy() {
    if (process.env.DATABASE_URL) {
      await this.$disconnect();
    }
  }
}

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findByMobile(mobile: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { mobile } });
  }

  async findByTelegram(chatId: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { telegramChatId: chatId } });
  }

  async create(data: any): Promise<User> {
    return this.prisma.user.create({ data });
  }

  async update(id: string, data: any): Promise<User> {
    return this.prisma.user.update({ where: { id }, data });
  }

  async findAll(filters?: any): Promise<UserWithFlats[]> {
    return this.prisma.user.findMany({ where: filters, include: { ownedFlats: true, tenantedFlats: true } });
  }
}

@Injectable()
export class PrismaFlatRepository implements FlatRepository {
  constructor(private prisma: PrismaService) {}

  async findById(id: string): Promise<Flat | null> {
    return this.prisma.flat.findUnique({ where: { id } });
  }

  async findByBlockAndFlat(block: string, flatNumber: string): Promise<Flat | null> {
    return this.prisma.flat.findUnique({ where: { block_flatNumber: { block, flatNumber } } });
  }

  async create(data: any): Promise<Flat> {
    return this.prisma.flat.create({ data });
  }

  async update(id: string, data: any): Promise<Flat> {
    return this.prisma.flat.update({ where: { id }, data });
  }

  async findAll(filters?: any): Promise<FlatWithOwnerTenant[]> {
    return this.prisma.flat.findMany({ where: filters, include: { owner: true, tenant: true } });
  }
}

@Injectable()
export class PrismaIncidentRepository implements IncidentRepository {
  constructor(private prisma: PrismaService) {}

  async findById(id: string): Promise<IncidentDetails | null> {
    return this.prisma.incident.findUnique({ 
      where: { id }, 
      include: { reporter: true, flat: true, assignee: true, approvals: { include: { approver: true } }, notes: { include: { user: true } } } 
    }) as Promise<IncidentDetails | null>;
  }

  async create(data: any): Promise<Incident> {
    return this.prisma.incident.create({ data });
  }

  async update(id: string, data: any): Promise<Incident> {
    return this.prisma.incident.update({ where: { id }, data });
  }

  async findAll(filters?: any): Promise<IncidentDetails[]> {
    return this.prisma.incident.findMany({ 
      where: filters, 
      include: { reporter: true, flat: true, assignee: true },
      orderBy: [
        { priority: 'asc' },
        { createdAt: 'desc' }
      ]
    }) as Promise<IncidentDetails[]>;
  }

  async createApproval(data: any): Promise<IncidentApproval> {
    return this.prisma.incidentApproval.create({ data });
  }

  async findApprovals(incidentId: string): Promise<IncidentApproval[]> {
    return this.prisma.incidentApproval.findMany({ where: { incidentId }, include: { approver: true } });
  }

  async createNote(data: any): Promise<IncidentNote> {
    return this.prisma.incidentNote.create({ data });
  }

  async findNotes(incidentId: string): Promise<IncidentNote[]> {
    return this.prisma.incidentNote.findMany({ where: { incidentId }, include: { user: true } });
  }
}

@Injectable()
export class PrismaPaymentRepository implements PaymentRepository {
  constructor(private prisma: PrismaService) {}

  async findById(id: string): Promise<PaymentDetails | null> {
    return this.prisma.payment.findUnique({ where: { id }, include: { flat: true, user: true, clubhouseBooking: true } }) as Promise<PaymentDetails | null>;
  }

  async findByOrderId(orderId: string): Promise<PaymentBasic | null> {
    return this.prisma.payment.findUnique({ where: { razorpayOrderId: orderId }, include: { flat: true, user: true } }) as Promise<PaymentBasic | null>;
  }

  async create(data: any): Promise<Payment> {
    return this.prisma.payment.create({ data });
  }

  async update(id: string, data: any): Promise<Payment> {
    return this.prisma.payment.update({ where: { id }, data });
  }

  async findAll(filters?: any): Promise<PaymentBasic[]> {
    return this.prisma.payment.findMany({ where: filters, include: { flat: true, user: true }, orderBy: { dueDate: 'asc' } }) as Promise<PaymentBasic[]>;
  }

  async createClubhouseBooking(data: any): Promise<ClubhouseBooking> {
    return this.prisma.clubhouseBooking.create({ data });
  }

  async findClubhouseBookingById(id: string): Promise<BookingDetails | null> {
    return this.prisma.clubhouseBooking.findUnique({ where: { id }, include: { bookedBy: true } }) as Promise<BookingDetails | null>;
  }

  async updateClubhouseBooking(id: string, data: any): Promise<ClubhouseBooking> {
    return this.prisma.clubhouseBooking.update({ where: { id }, data });
  }

  async findAllClubhouseBookings(filters?: any): Promise<BookingDetails[]> {
    return this.prisma.clubhouseBooking.findMany({ where: filters, include: { bookedBy: true } }) as Promise<BookingDetails[]>;
  }
}

@Injectable()
export class PrismaMarketplaceRepository implements MarketplaceRepository {
  constructor(private prisma: PrismaService) {}

  async findListingById(id: string): Promise<ListingDetails | null> {
    return this.prisma.marketplaceListing.findUnique({ where: { id }, include: { listedBy: true, bids: { include: { bidder: true } } } }) as Promise<ListingDetails | null>;
  }

  async createListing(data: any): Promise<MarketplaceListing> {
    return this.prisma.marketplaceListing.create({ data });
  }

  async updateListing(id: string, data: any): Promise<MarketplaceListing> {
    return this.prisma.marketplaceListing.update({ where: { id }, data });
  }

  async findAllListings(filters?: any): Promise<ListingBasic[]> {
    return this.prisma.marketplaceListing.findMany({ where: filters, include: { listedBy: true }, orderBy: { createdAt: 'desc' } }) as Promise<ListingBasic[]>;
  }

  async createBid(data: any): Promise<Bid> {
    return this.prisma.bid.create({ data });
  }

  async findBidsForListing(listingId: string): Promise<Bid[]> {
    return this.prisma.bid.findMany({ where: { listingId }, include: { bidder: true }, orderBy: { amount: 'desc' } });
  }

  async updateBid(id: string, data: any): Promise<Bid> {
    return this.prisma.bid.update({ where: { id }, data });
  }

  async findParkingById(id: string): Promise<ParkingDetails | null> {
    return this.prisma.parkingRental.findUnique({ where: { id }, include: { owner: true, renter: true, flat: true } }) as Promise<ParkingDetails | null>;
  }

  async createParking(data: any): Promise<ParkingRental> {
    return this.prisma.parkingRental.create({ data });
  }

  async updateParking(id: string, data: any): Promise<ParkingRental> {
    return this.prisma.parkingRental.update({ where: { id }, data });
  }

  async findAllParking(filters?: any): Promise<ParkingDetails[]> {
    return this.prisma.parkingRental.findMany({ where: filters, include: { owner: true, renter: true, flat: true } }) as Promise<ParkingDetails[]>;
  }

  async createAd(data: any): Promise<AdBoard> {
    return this.prisma.adBoard.create({ data });
  }

  async updateAd(id: string, data: any): Promise<AdBoard> {
    return this.prisma.adBoard.update({ where: { id }, data });
  }

  async findAllAds(filters?: any): Promise<AdDetails[]> {
    return this.prisma.adBoard.findMany({ where: filters, include: { postedBy: true }, orderBy: [{ pinUntil: 'desc' }, { createdAt: 'desc' }] }) as Promise<AdDetails[]>;
  }
}

@Injectable()
export class PrismaBroadcastRepository implements BroadcastRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: any): Promise<Broadcast> {
    return this.prisma.broadcast.create({ data });
  }

  async findById(id: string): Promise<BroadcastDetails | null> {
    return this.prisma.broadcast.findUnique({ where: { id }, include: { sender: true, deliveries: { include: { recipient: true } } } }) as Promise<BroadcastDetails | null>;
  }

  async findAll(filters?: any): Promise<BroadcastBasic[]> {
    return this.prisma.broadcast.findMany({ where: filters, include: { sender: true }, orderBy: { createdAt: 'desc' } }) as Promise<BroadcastBasic[]>;
  }

  async createDelivery(data: any): Promise<BroadcastDelivery> {
    return this.prisma.broadcastDelivery.create({ data });
  }

  async findDeliveries(broadcastId: string): Promise<(BroadcastDelivery & { recipient: User })[]> {
    return this.prisma.broadcastDelivery.findMany({ where: { broadcastId }, include: { recipient: true } }) as any;
  }
}

@Injectable()
export class PrismaMeetingMinutesRepository implements MeetingMinutesRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: any): Promise<MeetingMinutes> {
    return this.prisma.meetingMinutes.create({ data });
  }

  async findAll(filters?: any): Promise<MeetingMinutes[]> {
    return this.prisma.meetingMinutes.findMany({ where: filters, orderBy: { meetingDate: 'desc' } });
  }

  async findById(id: string): Promise<MeetingMinutes | null> {
    return this.prisma.meetingMinutes.findUnique({ where: { id } });
  }
}
