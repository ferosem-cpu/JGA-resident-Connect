import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  UserRepository, FlatRepository, IncidentRepository,
  PaymentRepository, MarketplaceRepository, BroadcastRepository, MeetingMinutesRepository,
  UserWithFlats, FlatWithOwnerTenant, IncidentDetails, PaymentDetails, PaymentBasic, BookingDetails, ListingDetails, ListingBasic, ParkingDetails, AdDetails, BroadcastDetails, BroadcastBasic
} from './database.interface';
import { 
  User, Flat, Incident, IncidentApproval, IncidentNote, 
  Payment, ClubhouseBooking, Broadcast, BroadcastDelivery, 
  MarketplaceListing, Bid, ParkingRental, AdBoard, MeetingMinutes,
  Role, UserStatus, IncidentCategory, IncidentPriority, IncidentStatus, PaymentStatus, PaymentType, ListingType, ListingStatus, BidStatus
} from '@prisma/client';

@Injectable()
export class JsonDatabaseService {
  private dataDir = path.join(process.cwd(), 'data');

  constructor() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    this.initializeFile('users.json', []);
    this.initializeFile('flats.json', this.getSeedFlats());
    this.initializeFile('incidents.json', []);
    this.initializeFile('incident_approvals.json', []);
    this.initializeFile('incident_notes.json', []);
    this.initializeFile('payments.json', []);
    this.initializeFile('clubhouse_bookings.json', []);
    this.initializeFile('broadcasts.json', []);
    this.initializeFile('broadcast_deliveries.json', []);
    this.initializeFile('marketplace_listings.json', []);
    this.initializeFile('bids.json', []);
    this.initializeFile('parking_rentals.json', []);
    this.initializeFile('ad_board.json', []);
    this.initializeFile('meeting_minutes.json', []);

    this.seedDefaultAdmin();
  }

  private initializeFile(filename: string, defaultData: any) {
    const filePath = path.join(this.dataDir, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), 'utf-8');
    }
  }

  readData<T>(filename: string): T[] {
    const filePath = path.join(this.dataDir, filename);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T[];
  }

  writeData<T>(filename: string, data: T[]): void {
    const filePath = path.join(this.dataDir, filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  private getSeedFlats() {
    const flats: any[] = [];
    const blocks = ['Block A', 'Block B', 'Block C'];
    const flatTypes = ['2BHK', '3BHK', '4BHK'];
    let idCounter = 1;

    for (const block of blocks) {
      for (let floor = 1; floor <= 4; floor++) {
        for (let num = 1; num <= 4; num++) {
          const flatNumber = `${floor}0${num}`;
          flats.push({
            id: `flat-${idCounter++}`,
            block,
            flatNumber,
            flatType: flatTypes[(floor + num) % 3],
            ownerId: null,
            tenantId: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
      }
    }
    return flats;
  }

  private seedDefaultAdmin() {
    const users = this.readData<any>('users.json');
    const adminExists = users.some(u => u.mobile === '9999999999');
    if (!adminExists) {
      users.push({
        id: 'super-admin-id',
        mobile: '9999999999',
        name: 'Super Admin',
        role: 'SUPER_ADMIN',
        status: 'APPROVED',
        residentType: 'OWNER',
        bioUnlockEnabled: false,
        telegramChatId: null,
        approvedById: null,
        approvedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      this.writeData('users.json', users);
    }
  }
}

@Injectable()
export class JsonUserRepository implements UserRepository {
  constructor(private db: JsonDatabaseService) {}

  async findById(id: string): Promise<User | null> {
    const users = this.db.readData<User>('users.json');
    return users.find(u => u.id === id) || null;
  }

  async findByMobile(mobile: string): Promise<User | null> {
    const users = this.db.readData<User>('users.json');
    return users.find(u => u.mobile === mobile) || null;
  }

  async findByTelegram(chatId: string): Promise<User | null> {
    const users = this.db.readData<User>('users.json');
    return users.find(u => u.telegramChatId === chatId) || null;
  }

  async create(data: any): Promise<User> {
    const users = this.db.readData<User>('users.json');
    const newUser = {
      id: data.id || `user-${Date.now()}`,
      mobile: data.mobile,
      name: data.name,
      role: data.role || Role.RESIDENT,
      status: data.status || UserStatus.PENDING,
      residentType: data.residentType || 'OWNER',
      bioUnlockEnabled: data.bioUnlockEnabled || false,
      telegramChatId: data.telegramChatId || null,
      approvedById: data.approvedById || null,
      approvedAt: data.approvedAt ? new Date(data.approvedAt) : null,
      rejectionReason: data.rejectionReason || null,
      createdAt: new Date(),
      updatedAt: new Date()
    } as User;

    users.push(newUser);
    this.db.writeData('users.json', users);
    return newUser;
  }

  async update(id: string, data: any): Promise<User> {
    const users = this.db.readData<User>('users.json');
    const index = users.findIndex(u => u.id === id);
    if (index === -1) throw new Error('User not found');

    const updated = {
      ...users[index],
      ...data,
      updatedAt: new Date()
    } as User;

    users[index] = updated;
    this.db.writeData('users.json', users);
    return updated;
  }

  async findAll(filters?: any): Promise<UserWithFlats[]> {
    let users = this.db.readData<User>('users.json');
    if (filters) {
      users = users.filter(u => {
        for (const key in filters) {
          if ((u as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const flats = this.db.readData<Flat>('flats.json');
    return users.map(u => {
      const owned = flats.filter(f => f.ownerId === u.id);
      const tenanted = flats.filter(f => f.tenantId === u.id);
      return {
        ...u,
        ownedFlats: owned,
        tenantedFlats: tenanted
      } as any;
    });
  }
}

@Injectable()
export class JsonFlatRepository implements FlatRepository {
  constructor(private db: JsonDatabaseService) {}

  async findById(id: string): Promise<Flat | null> {
    const flats = this.db.readData<Flat>('flats.json');
    return flats.find(f => f.id === id) || null;
  }

  async findByBlockAndFlat(block: string, flatNumber: string): Promise<Flat | null> {
    const flats = this.db.readData<Flat>('flats.json');
    return flats.find(f => f.block === block && f.flatNumber === flatNumber) || null;
  }

  async create(data: any): Promise<Flat> {
    const flats = this.db.readData<Flat>('flats.json');
    const newFlat = {
      id: data.id || `flat-${Date.now()}`,
      block: data.block,
      flatNumber: data.flatNumber,
      flatType: data.flatType,
      ownerId: data.ownerId || null,
      tenantId: data.tenantId || null,
      createdAt: new Date(),
      updatedAt: new Date()
    } as Flat;

    flats.push(newFlat);
    this.db.writeData('flats.json', flats);
    return newFlat;
  }

  async update(id: string, data: any): Promise<Flat> {
    const flats = this.db.readData<Flat>('flats.json');
    const index = flats.findIndex(f => f.id === id);
    if (index === -1) throw new Error('Flat not found');

    const updated = {
      ...flats[index],
      ...data,
      updatedAt: new Date()
    } as Flat;

    flats[index] = updated;
    this.db.writeData('flats.json', flats);
    return updated;
  }

  async findAll(filters?: any): Promise<FlatWithOwnerTenant[]> {
    let flats = this.db.readData<Flat>('flats.json');
    if (filters) {
      flats = flats.filter(f => {
        for (const key in filters) {
          if ((f as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const users = this.db.readData<User>('users.json');
    return flats.map(f => ({
      ...f,
      owner: users.find(u => u.id === f.ownerId) || null,
      tenant: users.find(u => u.id === f.tenantId) || null
    } as any));
  }
}

@Injectable()
export class JsonIncidentRepository implements IncidentRepository {
  constructor(private db: JsonDatabaseService) {}

  async findById(id: string): Promise<IncidentDetails | null> {
    const incidents = this.db.readData<Incident>('incidents.json');
    const inc = incidents.find(i => i.id === id);
    if (!inc) return null;

    const users = this.db.readData<User>('users.json');
    const flats = this.db.readData<Flat>('flats.json');
    const approvals = this.db.readData<IncidentApproval>('incident_approvals.json').filter(a => a.incidentId === id);
    const notes = this.db.readData<IncidentNote>('incident_notes.json').filter(n => n.incidentId === id);

    return {
      ...inc,
      reporter: users.find(u => u.id === inc.reporterId) || null,
      flat: flats.find(f => f.id === inc.flatId) || null,
      assignee: users.find(u => u.id === inc.assigneeId) || null,
      approvals: approvals.map(a => ({ ...a, approver: users.find(u => u.id === a.approverId) || null })),
      notes: notes.map(n => ({ ...n, user: users.find(u => u.id === n.userId) || null }))
    } as any;
  }

  async create(data: any): Promise<Incident> {
    const incidents = this.db.readData<Incident>('incidents.json');
    const newIncident = {
      id: data.id || `incident-${Date.now()}`,
      title: data.title,
      description: data.description,
      category: data.category,
      priority: data.priority,
      status: data.status || IncidentStatus.NEW,
      reporterId: data.reporterId,
      flatId: data.flatId || null,
      assigneeId: data.assigneeId || null,
      rating: data.rating || null,
      comment: data.comment || null,
      resolutionTime: data.resolutionTime || null,
      beforeImage: data.beforeImage || null,
      afterImage: data.afterImage || null,
      createdAt: new Date(),
      updatedAt: new Date()
    } as Incident;

    incidents.push(newIncident);
    this.db.writeData('incidents.json', incidents);
    return newIncident;
  }

  async update(id: string, data: any): Promise<Incident> {
    const incidents = this.db.readData<Incident>('incidents.json');
    const index = incidents.findIndex(i => i.id === id);
    if (index === -1) throw new Error('Incident not found');

    const updated = {
      ...incidents[index],
      ...data,
      updatedAt: new Date()
    } as Incident;

    incidents[index] = updated;
    this.db.writeData('incidents.json', incidents);
    return updated;
  }

  async findAll(filters?: any): Promise<IncidentDetails[]> {
    let incidents = this.db.readData<Incident>('incidents.json');
    if (filters) {
      incidents = incidents.filter(i => {
        for (const key in filters) {
          if ((i as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const users = this.db.readData<User>('users.json');
    const flats = this.db.readData<Flat>('flats.json');

    return incidents.map(i => ({
      ...i,
      reporter: users.find(u => u.id === i.reporterId) || null,
      flat: flats.find(f => f.id === i.flatId) || null,
      assignee: users.find(u => u.id === i.assigneeId) || null
    } as any)).sort((a, b) => {
      const priorityWeights = { P1: 1, P2: 2, P3: 3, P4: 4 };
      const weightA = priorityWeights[a.priority as keyof typeof priorityWeights] || 99;
      const weightB = priorityWeights[b.priority as keyof typeof priorityWeights] || 99;
      if (weightA !== weightB) return weightA - weightB;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }) as any;
  }

  async createApproval(data: any): Promise<IncidentApproval> {
    const approvals = this.db.readData<IncidentApproval>('incident_approvals.json');
    const newApproval = {
      id: data.id || `approval-${Date.now()}`,
      incidentId: data.incidentId,
      approverId: data.approverId,
      role: data.role,
      status: data.status,
      remarks: data.remarks || null,
      timestamp: new Date()
    } as IncidentApproval;

    approvals.push(newApproval);
    this.db.writeData('incident_approvals.json', approvals);
    return newApproval;
  }

  async findApprovals(incidentId: string): Promise<IncidentApproval[]> {
    const approvals = this.db.readData<IncidentApproval>('incident_approvals.json');
    const users = this.db.readData<User>('users.json');
    return approvals
      .filter(a => a.incidentId === incidentId)
      .map(a => ({ ...a, approver: users.find(u => u.id === a.approverId) || null })) as any;
  }

  async createNote(data: any): Promise<IncidentNote> {
    const notes = this.db.readData<IncidentNote>('incident_notes.json');
    const newNote = {
      id: data.id || `note-${Date.now()}`,
      incidentId: data.incidentId,
      userId: data.userId,
      content: data.content,
      imageUrl: data.imageUrl || null,
      createdAt: new Date()
    } as IncidentNote;

    notes.push(newNote);
    this.db.writeData('incident_notes.json', notes);
    return newNote;
  }

  async findNotes(incidentId: string): Promise<IncidentNote[]> {
    const notes = this.db.readData<IncidentNote>('incident_notes.json');
    const users = this.db.readData<User>('users.json');
    return notes
      .filter(n => n.incidentId === incidentId)
      .map(n => ({ ...n, user: users.find(u => u.id === n.userId) || null })) as any;
  }
}

@Injectable()
export class JsonPaymentRepository implements PaymentRepository {
  constructor(private db: JsonDatabaseService) {}

  async findById(id: string): Promise<PaymentDetails | null> {
    const payments = this.db.readData<Payment>('payments.json');
    const pay = payments.find(p => p.id === id);
    if (!pay) return null;

    const flats = this.db.readData<Flat>('flats.json');
    const users = this.db.readData<User>('users.json');
    const bookings = this.db.readData<ClubhouseBooking>('clubhouse_bookings.json');

    return {
      ...pay,
      flat: flats.find(f => f.id === pay.flatId) || null,
      user: users.find(u => u.id === pay.userId) || null,
      clubhouseBooking: bookings.find(b => b.id === pay.clubhouseBookingId) || null
    } as any;
  }

  async findByOrderId(orderId: string): Promise<PaymentBasic | null> {
    const payments = this.db.readData<Payment>('payments.json');
    const pay = payments.find(p => p.razorpayOrderId === orderId);
    if (!pay) return null;

    const flats = this.db.readData<Flat>('flats.json');
    const users = this.db.readData<User>('users.json');

    return {
      ...pay,
      flat: flats.find(f => f.id === pay.flatId) || null,
      user: users.find(u => u.id === pay.userId) || null
    } as any;
  }

  async create(data: any): Promise<Payment> {
    const payments = this.db.readData<Payment>('payments.json');
    const newPayment = {
      id: data.id || `payment-${Date.now()}`,
      flatId: data.flatId,
      userId: data.userId,
      amount: data.amount,
      convenienceFee: data.convenienceFee,
      totalPaid: data.totalPaid,
      dueDate: new Date(data.dueDate),
      status: data.status || PaymentStatus.PENDING,
      type: data.type,
      razorpayOrderId: data.razorpayOrderId || null,
      razorpayPaymentId: data.razorpayPaymentId || null,
      paymentMode: data.paymentMode || null,
      invoiceNumber: data.invoiceNumber || `INV-${Date.now()}`,
      description: data.description || null,
      paidAt: data.paidAt ? new Date(data.paidAt) : null,
      clubhouseBookingId: data.clubhouseBookingId || null,
      createdAt: new Date(),
      updatedAt: new Date()
    } as Payment;

    payments.push(newPayment);
    this.db.writeData('payments.json', payments);
    return newPayment;
  }

  async update(id: string, data: any): Promise<Payment> {
    const payments = this.db.readData<Payment>('payments.json');
    const index = payments.findIndex(p => p.id === id);
    if (index === -1) throw new Error('Payment not found');

    const updated = {
      ...payments[index],
      ...data,
      updatedAt: new Date()
    } as Payment;

    payments[index] = updated;
    this.db.writeData('payments.json', payments);
    return updated;
  }

  async findAll(filters?: any): Promise<PaymentBasic[]> {
    let payments = this.db.readData<Payment>('payments.json');
    if (filters) {
      payments = payments.filter(p => {
        for (const key in filters) {
          if ((p as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const flats = this.db.readData<Flat>('flats.json');
    const users = this.db.readData<User>('users.json');

    return payments.map(p => ({
      ...p,
      flat: flats.find(f => f.id === p.flatId) || null,
      user: users.find(u => u.id === p.userId) || null
    } as any)).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }

  async createClubhouseBooking(data: any): Promise<ClubhouseBooking> {
    const bookings = this.db.readData<ClubhouseBooking>('clubhouse_bookings.json');
    const newBooking = {
      id: data.id || `booking-${Date.now()}`,
      spaceName: data.spaceName,
      startTime: new Date(data.startTime),
      endTime: new Date(data.endTime),
      amount: data.amount,
      bookedById: data.bookedById,
      status: data.status || 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date()
    } as ClubhouseBooking;

    bookings.push(newBooking);
    this.db.writeData('clubhouse_bookings.json', bookings);
    return newBooking;
  }

  async findClubhouseBookingById(id: string): Promise<BookingDetails | null> {
    const bookings = this.db.readData<ClubhouseBooking>('clubhouse_bookings.json');
    const bk = bookings.find(b => b.id === id);
    if (!bk) return null;

    const users = this.db.readData<User>('users.json');
    return {
      ...bk,
      bookedBy: users.find(u => u.id === bk.bookedById) || null
    } as any;
  }

  async updateClubhouseBooking(id: string, data: any): Promise<ClubhouseBooking> {
    const bookings = this.db.readData<ClubhouseBooking>('clubhouse_bookings.json');
    const index = bookings.findIndex(b => b.id === id);
    if (index === -1) throw new Error('Booking not found');

    const updated = {
      ...bookings[index],
      ...data,
      updatedAt: new Date()
    } as ClubhouseBooking;

    bookings[index] = updated;
    this.db.writeData('clubhouse_bookings.json', bookings);
    return updated;
  }

  async findAllClubhouseBookings(filters?: any): Promise<BookingDetails[]> {
    let bookings = this.db.readData<ClubhouseBooking>('clubhouse_bookings.json');
    if (filters) {
      bookings = bookings.filter(b => {
        for (const key in filters) {
          if ((b as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const users = this.db.readData<User>('users.json');
    return bookings.map(b => ({
      ...b,
      bookedBy: users.find(u => u.id === b.bookedById) || null
    } as any));
  }
}

@Injectable()
export class JsonMarketplaceRepository implements MarketplaceRepository {
  constructor(private db: JsonDatabaseService) {}

  async findListingById(id: string): Promise<ListingDetails | null> {
    const listings = this.db.readData<MarketplaceListing>('marketplace_listings.json');
    const ls = listings.find(l => l.id === id);
    if (!ls) return null;

    const users = this.db.readData<User>('users.json');
    const bids = this.db.readData<Bid>('bids.json').filter(b => b.listingId === id);

    return {
      ...ls,
      listedBy: users.find(u => u.id === ls.listedById) || null,
      bids: bids
        .map(b => ({ ...b, bidder: users.find(u => u.id === b.bidderId) || null }))
        .sort((a, b) => b.amount - a.amount)
    } as any;
  }

  async createListing(data: any): Promise<MarketplaceListing> {
    const listings = this.db.readData<MarketplaceListing>('marketplace_listings.json');
    const newListing = {
      id: data.id || `listing-${Date.now()}`,
      title: data.title,
      description: data.description,
      type: data.type,
      minPrice: data.minPrice,
      minIncrement: data.minIncrement || 1000,
      deposit: data.deposit || null,
      durationDays: data.durationDays || 30,
      listedById: data.listedById,
      status: data.status || ListingStatus.PENDING,
      specs: data.specs || {},
      approvedById: data.approvedById || null,
      expiredAt: new Date(data.expiredAt),
      images: data.images || [],
      createdAt: new Date(),
      updatedAt: new Date()
    } as MarketplaceListing;

    listings.push(newListing);
    this.db.writeData('marketplace_listings.json', listings);
    return newListing;
  }

  async updateListing(id: string, data: any): Promise<MarketplaceListing> {
    const listings = this.db.readData<MarketplaceListing>('marketplace_listings.json');
    const index = listings.findIndex(l => l.id === id);
    if (index === -1) throw new Error('Listing not found');

    const updated = {
      ...listings[index],
      ...data,
      updatedAt: new Date()
    } as MarketplaceListing;

    listings[index] = updated;
    this.db.writeData('marketplace_listings.json', listings);
    return updated;
  }

  async findAllListings(filters?: any): Promise<ListingBasic[]> {
    let listings = this.db.readData<MarketplaceListing>('marketplace_listings.json');
    if (filters) {
      listings = listings.filter(l => {
        for (const key in filters) {
          if ((l as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const users = this.db.readData<User>('users.json');
    return listings.map(l => ({
      ...l,
      listedBy: users.find(u => u.id === l.listedById) || null
    } as any)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createBid(data: any): Promise<Bid> {
    const bids = this.db.readData<Bid>('bids.json');
    const newBid = {
      id: data.id || `bid-${Date.now()}`,
      listingId: data.listingId,
      bidderId: data.bidderId,
      amount: data.amount,
      status: data.status || BidStatus.PLACED,
      remarks: data.remarks || null,
      timestamp: new Date()
    } as Bid;

    bids.push(newBid);
    this.db.writeData('bids.json', bids);
    return newBid;
  }

  async findBidsForListing(listingId: string): Promise<Bid[]> {
    const bids = this.db.readData<Bid>('bids.json');
    const users = this.db.readData<User>('users.json');
    return bids
      .filter(b => b.listingId === listingId)
      .map(b => ({ ...b, bidder: users.find(u => u.id === b.bidderId) || null }))
      .sort((a, b) => b.amount - a.amount) as any;
  }

  async updateBid(id: string, data: any): Promise<Bid> {
    const bids = this.db.readData<Bid>('bids.json');
    const index = bids.findIndex(b => b.id === id);
    if (index === -1) throw new Error('Bid not found');

    const updated = {
      ...bids[index],
      ...data
    } as Bid;

    bids[index] = updated;
    this.db.writeData('bids.json', bids);
    return updated;
  }

  async findParkingById(id: string): Promise<ParkingDetails | null> {
    const parking = this.db.readData<ParkingRental>('parking_rentals.json');
    const pk = parking.find(p => p.id === id);
    if (!pk) return null;

    const users = this.db.readData<User>('users.json');
    const flats = this.db.readData<Flat>('flats.json');

    return {
      ...pk,
      owner: users.find(u => u.id === pk.ownerId) || null,
      renter: users.find(u => u.id === pk.renterId) || null,
      flat: flats.find(f => f.id === pk.flatId) || null
    } as any;
  }

  async createParking(data: any): Promise<ParkingRental> {
    const parking = this.db.readData<ParkingRental>('parking_rentals.json');
    const newPk = {
      id: data.id || `parking-${Date.now()}`,
      slotDetails: data.slotDetails,
      ownerId: data.ownerId,
      renterId: data.renterId || null,
      flatId: data.flatId,
      monthlyRent: data.monthlyRent,
      status: data.status || 'AVAILABLE',
      createdAt: new Date(),
      updatedAt: new Date()
    } as ParkingRental;

    parking.push(newPk);
    this.db.writeData('parking_rentals.json', parking);
    return newPk;
  }

  async updateParking(id: string, data: any): Promise<ParkingRental> {
    const parking = this.db.readData<ParkingRental>('parking_rentals.json');
    const index = parking.findIndex(p => p.id === id);
    if (index === -1) throw new Error('Parking not found');

    const updated = {
      ...parking[index],
      ...data,
      updatedAt: new Date()
    } as ParkingRental;

    parking[index] = updated;
    this.db.writeData('parking_rentals.json', parking);
    return updated;
  }

  async findAllParking(filters?: any): Promise<ParkingDetails[]> {
    let parking = this.db.readData<ParkingRental>('parking_rentals.json');
    if (filters) {
      parking = parking.filter(p => {
        for (const key in filters) {
          if ((p as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const users = this.db.readData<User>('users.json');
    const flats = this.db.readData<Flat>('flats.json');

    return parking.map(p => ({
      ...p,
      owner: users.find(u => u.id === p.ownerId) || null,
      renter: users.find(u => u.id === p.renterId) || null,
      flat: flats.find(f => f.id === p.flatId) || null
    } as any));
  }

  async createAd(data: any): Promise<AdBoard> {
    const ads = this.db.readData<AdBoard>('ad_board.json');
    const newAd = {
      id: data.id || `ad-${Date.now()}`,
      title: data.title,
      description: data.description,
      imageUrl: data.imageUrl || null,
      postedById: data.postedById,
      pinUntil: data.pinUntil ? new Date(data.pinUntil) : null,
      expiredAt: new Date(data.expiredAt),
      createdAt: new Date(),
      updatedAt: new Date()
    } as AdBoard;

    ads.push(newAd);
    this.db.writeData('ad_board.json', ads);
    return newAd;
  }

  async updateAd(id: string, data: any): Promise<AdBoard> {
    const ads = this.db.readData<AdBoard>('ad_board.json');
    const index = ads.findIndex(a => a.id === id);
    if (index === -1) throw new Error('Ad not found');

    const updated = {
      ...ads[index],
      ...data,
      updatedAt: new Date()
    } as AdBoard;

    ads[index] = updated;
    this.db.writeData('ad_board.json', ads);
    return updated;
  }

  async findAllAds(filters?: any): Promise<AdDetails[]> {
    let ads = this.db.readData<AdBoard>('ad_board.json');
    if (filters) {
      ads = ads.filter(a => {
        for (const key in filters) {
          if ((a as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const users = this.db.readData<User>('users.json');
    return ads.map(a => ({
      ...a,
      postedBy: users.find(u => u.id === a.postedById) || null
    } as any)).sort((a, b) => {
      const pinA = a.pinUntil ? new Date(a.pinUntil).getTime() : 0;
      const pinB = b.pinUntil ? new Date(b.pinUntil).getTime() : 0;
      if (pinA !== pinB) return pinB - pinA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }
}

@Injectable()
export class JsonBroadcastRepository implements BroadcastRepository {
  constructor(private db: JsonDatabaseService) {}

  async create(data: any): Promise<Broadcast> {
    const broadcasts = this.db.readData<Broadcast>('broadcasts.json');
    const newBroadcast = {
      id: data.id || `broadcast-${Date.now()}`,
      title: data.title,
      message: data.message,
      senderId: data.senderId,
      audienceType: data.audienceType,
      targetBlock: data.targetBlock || null,
      targetFlat: data.targetFlat || null,
      targetRole: data.targetRole || null,
      channels: data.channels || [],
      attachmentUrl: data.attachmentUrl || null,
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
      status: data.status || 'SENT',
      createdAt: new Date()
    } as Broadcast;

    broadcasts.push(newBroadcast);
    this.db.writeData('broadcasts.json', broadcasts);
    return newBroadcast;
  }

  async findById(id: string): Promise<BroadcastDetails | null> {
    const broadcasts = this.db.readData<Broadcast>('broadcasts.json');
    const bc = broadcasts.find(b => b.id === id);
    if (!bc) return null;

    const users = this.db.readData<User>('users.json');
    const deliveries = this.db.readData<BroadcastDelivery>('broadcast_deliveries.json').filter(d => d.broadcastId === id);

    return {
      ...bc,
      sender: users.find(u => u.id === bc.senderId) || null,
      deliveries: deliveries
    } as any;
  }

  async findAll(filters?: any): Promise<BroadcastBasic[]> {
    let broadcasts = this.db.readData<Broadcast>('broadcasts.json');
    if (filters) {
      broadcasts = broadcasts.filter(b => {
        for (const key in filters) {
          if ((b as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    const users = this.db.readData<User>('users.json');
    return broadcasts.map(b => ({
      ...b,
      sender: users.find(u => u.id === b.senderId) || null
    } as any)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createDelivery(data: any): Promise<BroadcastDelivery> {
    const deliveries = this.db.readData<BroadcastDelivery>('broadcast_deliveries.json');
    const newDelivery = {
      id: data.id || `delivery-${Date.now()}`,
      broadcastId: data.broadcastId,
      recipientId: data.recipientId,
      channel: data.channel,
      status: data.status,
      failedReason: data.failedReason || null,
      timestamp: new Date()
    } as BroadcastDelivery;

    deliveries.push(newDelivery);
    this.db.writeData('broadcast_deliveries.json', deliveries);
    return newDelivery;
  }

  async findDeliveries(broadcastId: string): Promise<(BroadcastDelivery & { recipient: User })[]> {
    const deliveries = this.db.readData<BroadcastDelivery>('broadcast_deliveries.json');
    const users = this.db.readData<User>('users.json');
    return deliveries
      .filter(d => d.broadcastId === broadcastId)
      .map(d => ({ ...d, recipient: users.find(u => u.id === d.recipientId) || null })) as any;
  }
}

@Injectable()
export class JsonMeetingMinutesRepository implements MeetingMinutesRepository {
  constructor(private db: JsonDatabaseService) {}

  async create(data: any): Promise<MeetingMinutes> {
    const minutesList = this.db.readData<MeetingMinutes>('meeting_minutes.json');
    const newMinutes = {
      id: data.id || `minutes-${Date.now()}`,
      title: data.title,
      type: data.type,
      meetingDate: new Date(data.meetingDate),
      pdfUrl: data.pdfUrl,
      summary: data.summary,
      createdAt: new Date(),
      updatedAt: new Date()
    } as MeetingMinutes;

    minutesList.push(newMinutes);
    this.db.writeData('meeting_minutes.json', minutesList);
    return newMinutes;
  }

  async findAll(filters?: any): Promise<MeetingMinutes[]> {
    let minutesList = this.db.readData<MeetingMinutes>('meeting_minutes.json');
    if (filters) {
      minutesList = minutesList.filter(m => {
        for (const key in filters) {
          if ((m as any)[key] !== filters[key]) return false;
        }
        return true;
      });
    }
    return minutesList.sort((a, b) => new Date(b.meetingDate).getTime() - new Date(a.meetingDate).getTime());
  }

  async findById(id: string): Promise<MeetingMinutes | null> {
    const minutesList = this.db.readData<MeetingMinutes>('meeting_minutes.json');
    return minutesList.find(m => m.id === id) || null;
  }
}
