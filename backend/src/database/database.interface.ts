import { 
  User, Flat, Incident, IncidentApproval, IncidentNote, 
  Payment, ClubhouseBooking, Broadcast, BroadcastDelivery, 
  MarketplaceListing, Bid, ParkingRental, AdBoard, MeetingMinutes
} from '@prisma/client';

export type UserWithFlats = User & { ownedFlats?: Flat[]; tenantedFlats?: Flat[] };
export type FlatWithOwnerTenant = Flat & { owner?: User | null; tenant?: User | null };
export type IncidentDetails = Incident & { 
  reporter: User; 
  flat: Flat | null; 
  assignee: User | null; 
  approvals?: (IncidentApproval & { approver?: User })[]; 
  notes?: (IncidentNote & { user?: User })[]; 
};
export type PaymentDetails = Payment & { flat: Flat; user: User; clubhouseBooking: ClubhouseBooking | null };
export type PaymentBasic = Payment & { flat: Flat; user: User };
export type BookingDetails = ClubhouseBooking & { bookedBy: User };
export type ListingDetails = MarketplaceListing & { listedBy: User; bids: (Bid & { bidder: User })[] };
export type ListingBasic = MarketplaceListing & { listedBy: User };
export type ParkingDetails = ParkingRental & { owner: User; renter: User | null; flat: Flat };
export type AdDetails = AdBoard & { postedBy: User };
export type BroadcastDetails = Broadcast & { sender: User; deliveries: (BroadcastDelivery & { recipient?: User })[] };
export type BroadcastBasic = Broadcast & { sender: User };

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByMobile(mobile: string): Promise<User | null>;
  abstract findByTelegram(chatId: string): Promise<User | null>;
  abstract create(data: Partial<User>): Promise<User>;
  abstract update(id: string, data: Partial<User>): Promise<User>;
  abstract findAll(filters?: any): Promise<UserWithFlats[]>;
}

export abstract class FlatRepository {
  abstract findById(id: string): Promise<Flat | null>;
  abstract findByBlockAndFlat(block: string, flatNumber: string): Promise<Flat | null>;
  abstract create(data: Partial<Flat>): Promise<Flat>;
  abstract update(id: string, data: Partial<Flat>): Promise<Flat>;
  abstract findAll(filters?: any): Promise<FlatWithOwnerTenant[]>;
}

export abstract class IncidentRepository {
  abstract findById(id: string): Promise<IncidentDetails | null>;
  abstract create(data: Partial<Incident>): Promise<Incident>;
  abstract update(id: string, data: Partial<Incident>): Promise<Incident>;
  abstract findAll(filters?: any): Promise<IncidentDetails[]>;
  abstract createApproval(data: Partial<IncidentApproval>): Promise<IncidentApproval>;
  abstract findApprovals(incidentId: string): Promise<IncidentApproval[]>;
  abstract createNote(data: Partial<IncidentNote>): Promise<IncidentNote>;
  abstract findNotes(incidentId: string): Promise<IncidentNote[]>;
}

export abstract class PaymentRepository {
  abstract findById(id: string): Promise<PaymentDetails | null>;
  abstract findByOrderId(orderId: string): Promise<PaymentBasic | null>;
  abstract create(data: Partial<Payment>): Promise<Payment>;
  abstract update(id: string, data: Partial<Payment>): Promise<Payment>;
  abstract findAll(filters?: any): Promise<PaymentBasic[]>;
  abstract createClubhouseBooking(data: Partial<ClubhouseBooking>): Promise<ClubhouseBooking>;
  abstract findClubhouseBookingById(id: string): Promise<BookingDetails | null>;
  abstract updateClubhouseBooking(id: string, data: Partial<ClubhouseBooking>): Promise<ClubhouseBooking>;
  abstract findAllClubhouseBookings(filters?: any): Promise<BookingDetails[]>;
}

export abstract class MarketplaceRepository {
  abstract findListingById(id: string): Promise<ListingDetails | null>;
  abstract createListing(data: Partial<MarketplaceListing>): Promise<MarketplaceListing>;
  abstract updateListing(id: string, data: Partial<MarketplaceListing>): Promise<MarketplaceListing>;
  abstract findAllListings(filters?: any): Promise<ListingBasic[]>;
  abstract createBid(data: Partial<Bid>): Promise<Bid>;
  abstract findBidsForListing(listingId: string): Promise<Bid[]>;
  abstract updateBid(id: string, data: Partial<Bid>): Promise<Bid>;
  abstract findParkingById(id: string): Promise<ParkingDetails | null>;
  abstract createParking(data: Partial<ParkingRental>): Promise<ParkingRental>;
  abstract updateParking(id: string, data: Partial<ParkingRental>): Promise<ParkingRental>;
  abstract findAllParking(filters?: any): Promise<ParkingDetails[]>;
  abstract createAd(data: Partial<AdBoard>): Promise<AdBoard>;
  abstract updateAd(id: string, data: Partial<AdBoard>): Promise<AdBoard>;
  abstract findAllAds(filters?: any): Promise<AdDetails[]>;
}

export abstract class BroadcastRepository {
  abstract create(data: Partial<Broadcast>): Promise<Broadcast>;
  abstract findById(id: string): Promise<BroadcastDetails | null>;
  abstract findAll(filters?: any): Promise<BroadcastBasic[]>;
  abstract createDelivery(data: Partial<BroadcastDelivery>): Promise<BroadcastDelivery>;
  abstract findDeliveries(broadcastId: string): Promise<(BroadcastDelivery & { recipient: User })[]>;
}

export abstract class MeetingMinutesRepository {
  abstract create(data: Partial<MeetingMinutes>): Promise<MeetingMinutes>;
  abstract findAll(filters?: any): Promise<MeetingMinutes[]>;
  abstract findById(id: string): Promise<MeetingMinutes | null>;
}
