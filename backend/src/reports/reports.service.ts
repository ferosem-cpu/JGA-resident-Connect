import { Injectable } from '@nestjs/common';
import { 
  UserRepository, FlatRepository, IncidentRepository, 
  PaymentRepository, MarketplaceRepository, BroadcastRepository 
} from '../database/database.interface';
import { Role, User, IncidentStatus, PaymentStatus } from '@prisma/client';

@Injectable()
export class ReportsService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly flatRepo: FlatRepository,
    private readonly incidentRepo: IncidentRepository,
    private readonly paymentRepo: PaymentRepository,
    private readonly marketplaceRepo: MarketplaceRepository,
    private readonly broadcastRepo: BroadcastRepository
  ) {}

  async getIncidentReport(user: User, filters: any): Promise<any> {
    if (user.role === Role.BLOCK_REP) {
      const flats = await this.flatRepo.findAll({ block: filters.block || 'Block A' });
      filters.flatId = { in: flats.map(f => f.id) };
    } else if (user.role === Role.MAINTENANCE) {
      filters.assigneeId = user.id;
    } else if (user.role === Role.RESIDENT) {
      filters.reporterId = user.id;
    }

    const incidents = await this.incidentRepo.findAll(filters);

    const total = incidents.length;
    const resolved = incidents.filter(i => i.status === IncidentStatus.RESOLVED || i.status === IncidentStatus.CLOSED).length;
    const pending = total - resolved;

    const priorityBreakdown = { P1: 0, P2: 0, P3: 0, P4: 0 };
    const categoryBreakdown: Record<string, number> = {};

    incidents.forEach(i => {
      priorityBreakdown[i.priority]++;
      categoryBreakdown[i.category] = (categoryBreakdown[i.category] || 0) + 1;
    });

    return {
      summary: { total, resolved, pending, priorityBreakdown, categoryBreakdown },
      data: incidents
    };
  }

  async getPaymentReport(user: User, filters: any): Promise<any> {
    const allowed: Role[] = [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY];
    if (!allowed.includes(user.role)) {
      if (user.role === Role.RESIDENT) {
        filters.userId = user.id;
      } else {
        throw new BadRequestException('You do not have access to payment reports');
      }
    }

    const payments = await this.paymentRepo.findAll(filters);

    const expected = payments.reduce((acc, p) => acc + p.amount, 0);
    const collected = payments.filter(p => p.status === PaymentStatus.PAID).reduce((acc, p) => acc + p.amount, 0);
    const outstanding = expected - collected;

    return {
      summary: { expected, collected, outstanding },
      data: payments
    };
  }

  async getMarketplaceReport(user: User, filters: any): Promise<any> {
    const allowed: Role[] = [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY];
    if (!allowed.includes(user.role)) {
      throw new BadRequestException('You do not have access to marketplace transaction reports');
    }

    const listings = await this.marketplaceRepo.findAllListings(filters);
    const active = listings.filter(l => l.status === 'ACTIVE').length;
    const accepted = listings.filter(l => l.status === 'ACCEPTED').length;

    return {
      summary: { total: listings.length, active, accepted },
      data: listings
    };
  }

  async getBroadcastReport(user: User, filters: any): Promise<any> {
    const allowed: Role[] = [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY];
    if (!allowed.includes(user.role)) {
      throw new BadRequestException('You do not have access to broadcast delivery audits');
    }

    const broadcasts = await this.broadcastRepo.findAll(filters);
    
    const enriched = [];
    for (const bc of broadcasts) {
      const details = await this.broadcastRepo.findById(bc.id);
      if (details) {
        const total = details.deliveries.length;
        const delivered = details.deliveries.filter((d: any) => d.status === 'DELIVERED').length;
        const failed = total - delivered;
        enriched.push({
          ...bc,
          stats: { total, delivered, failed }
        });
      }
    }

    return enriched;
  }

  async getResidentReport(user: User, filters: any): Promise<any> {
    const allowed: Role[] = [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY];
    if (!allowed.includes(user.role)) {
      throw new BadRequestException('You do not have access to the resident directory reports');
    }

    const residents = await this.userRepo.findAll(filters);
    const flats = await this.flatRepo.findAll();

    const stats = {
      totalResidents: residents.length,
      owners: residents.filter(r => r.residentType === 'OWNER').length,
      tenants: residents.filter(r => r.residentType === 'TENANT').length,
      pendingApproval: residents.filter(r => r.status === 'PENDING').length
    };

    return {
      stats,
      data: residents,
      flats
    };
  }
}

// Simple exception helper to prevent compilation issues
class BadRequestException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequestException';
  }
}
