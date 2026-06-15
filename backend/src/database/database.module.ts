import { Module, Global } from '@nestjs/common';
import { PrismaService, PrismaUserRepository, PrismaFlatRepository, PrismaIncidentRepository, PrismaPaymentRepository, PrismaMarketplaceRepository, PrismaBroadcastRepository, PrismaMeetingMinutesRepository } from './prisma.service';
import { JsonDatabaseService, JsonUserRepository, JsonFlatRepository, JsonIncidentRepository, JsonPaymentRepository, JsonMarketplaceRepository, JsonBroadcastRepository, JsonMeetingMinutesRepository } from './json-db.service';
import { UserRepository, FlatRepository, IncidentRepository, PaymentRepository, MarketplaceRepository, BroadcastRepository, MeetingMinutesRepository } from './database.interface';

const isPostgresConfigured = () => {
  return !!process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0;
};

@Global()
@Module({
  providers: [
    PrismaService,
    JsonDatabaseService,
    {
      provide: UserRepository,
      useClass: isPostgresConfigured() ? PrismaUserRepository : JsonUserRepository,
    },
    {
      provide: FlatRepository,
      useClass: isPostgresConfigured() ? PrismaFlatRepository : JsonFlatRepository,
    },
    {
      provide: IncidentRepository,
      useClass: isPostgresConfigured() ? PrismaIncidentRepository : JsonIncidentRepository,
    },
    {
      provide: PaymentRepository,
      useClass: isPostgresConfigured() ? PrismaPaymentRepository : JsonPaymentRepository,
    },
    {
      provide: MarketplaceRepository,
      useClass: isPostgresConfigured() ? PrismaMarketplaceRepository : JsonMarketplaceRepository,
    },
    {
      provide: BroadcastRepository,
      useClass: isPostgresConfigured() ? PrismaBroadcastRepository : JsonBroadcastRepository,
    },
    {
      provide: MeetingMinutesRepository,
      useClass: isPostgresConfigured() ? PrismaMeetingMinutesRepository : JsonMeetingMinutesRepository,
    },
  ],
  exports: [
    UserRepository,
    FlatRepository,
    IncidentRepository,
    PaymentRepository,
    MarketplaceRepository,
    BroadcastRepository,
    MeetingMinutesRepository,
  ],
})
export class DatabaseModule {}
