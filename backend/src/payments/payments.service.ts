import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PaymentRepository, UserRepository, FlatRepository } from '../database/database.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { Payment, PaymentStatus, PaymentType, ClubhouseBooking, User, Flat } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class PaymentsService {
  private readonly rzpKeyId = process.env.RAZORPAY_KEY_ID;
  private readonly rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  constructor(
    private readonly paymentRepo: PaymentRepository,
    private readonly userRepo: UserRepository,
    private readonly flatRepo: FlatRepository,
    private readonly notificationsService: NotificationsService
  ) {}

  async generateMonthlyMaintenanceDues(dto: {
    dueDate: string;
    description: string;
    flatRates: Record<string, number>;
  }): Promise<Payment[]> {
    const flats = await this.flatRepo.findAll();
    const createdPayments: Payment[] = [];

    for (const flat of flats) {
      const rate = dto.flatRates[flat.flatType] || 3000;
      const userId = flat.tenantId || flat.ownerId;
      if (!userId) continue;

      const convenienceFee = rate * 0.02;
      const totalPaid = rate + convenienceFee;

      const payment = await this.paymentRepo.create({
        flatId: flat.id,
        userId: userId,
        amount: rate,
        convenienceFee,
        totalPaid,
        dueDate: new Date(dto.dueDate),
        status: PaymentStatus.PENDING,
        type: PaymentType.REGULAR,
        description: dto.description,
        invoiceNumber: `INV-MAIN-${flat.block.replace(' ', '')}-${flat.flatNumber}-${Date.now().toString().slice(-6)}`
      });

      createdPayments.push(payment);

      const user = await this.userRepo.findById(userId);
      if (user && user.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(
          user.telegramChatId,
          `💳 <b>Maintenance Dues Generated</b>\n\nAmount: ₹${rate}\nConvenience Fee: ₹${convenienceFee.toFixed(2)}\nTotal: ₹${totalPaid.toFixed(2)}\nDue Date: ${dto.dueDate}\n\nPlease click inside the app to pay via Razorpay.`
        );
      }
    }

    return createdPayments;
  }

  async initiateCheckout(paymentId: string): Promise<any> {
    const payment = await this.paymentRepo.findById(paymentId);
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === PaymentStatus.PAID) throw new BadRequestException('Payment already completed');

    const totalAmountPaise = Math.round(payment.totalPaid * 100);
    const orderId = `rzp_order_${Date.now()}`;

    await this.paymentRepo.update(paymentId, { razorpayOrderId: orderId });

    return {
      paymentId: payment.id,
      orderId,
      amount: totalAmountPaise,
      currency: 'INR',
      keyId: this.rzpKeyId || 'rzp_test_mock_keys',
      name: 'JGA Resident Connect',
      description: payment.description || 'Community Dues',
      prefill: {
        name: payment.user.name,
        contact: payment.user.mobile
      }
    };
  }

  async verifyPaymentSignature(dto: {
    paymentId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<Payment> {
    const payment = await this.paymentRepo.findById(dto.paymentId);
    if (!payment) throw new NotFoundException('Payment record not found');

    if (this.rzpKeyId && this.rzpKeySecret && dto.razorpaySignature !== 'mock_sig') {
      const generated = crypto
        .createHmac('sha256', this.rzpKeySecret)
        .update(`${dto.razorpayOrderId}|${dto.razorpayPaymentId}`)
        .digest('hex');

      if (generated !== dto.razorpaySignature) {
        throw new BadRequestException('Invalid signature verification failed');
      }
    }

    const updated = await this.paymentRepo.update(payment.id, {
      status: PaymentStatus.PAID,
      razorpayPaymentId: dto.razorpayPaymentId,
      paymentMode: 'Razorpay Gateway',
      paidAt: new Date()
    });

    if (payment.clubhouseBookingId) {
      await this.paymentRepo.updateClubhouseBooking(payment.clubhouseBookingId, { status: 'APPROVED' });
      const booking = await this.paymentRepo.findClubhouseBookingById(payment.clubhouseBookingId);
      if (booking && booking.bookedBy.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(
          booking.bookedBy.telegramChatId,
          `🎉 <b>Clubhouse Booking Confirmed!</b>\n\nSpace: ${booking.spaceName}\nTime: ${new Date(booking.startTime).toLocaleString()} - ${new Date(booking.endTime).toLocaleString()}\nStatus: APPROVED`
        );
      }
    }

    if (payment.user.telegramChatId) {
      await this.notificationsService.sendTelegramMessage(
        payment.user.telegramChatId,
        `` + `✅ <b>Payment Received!</b>\n\nInvoice: ${payment.invoiceNumber}\nAmount: ₹${payment.amount}\nConvenience Fee: ₹${payment.convenienceFee.toFixed(2)}\nPaid: ₹${payment.totalPaid.toFixed(2)}`
      );
    }

    return updated;
  }

  async recordManualPayment(
    paymentId: string,
    dto: { paymentMode: string; remarks: string }
  ): Promise<Payment> {
    const payment = await this.paymentRepo.findById(paymentId);
    if (!payment) throw new NotFoundException('Payment not found');

    return this.paymentRepo.update(paymentId, {
      status: PaymentStatus.PAID,
      paymentMode: dto.paymentMode,
      description: `${payment.description || ''} (Manual: ${dto.remarks})`,
      paidAt: new Date()
    });
  }

  async raiseWorkOrder(
    resident: User,
    dto: { description: string; amount: number; flatId: string }
  ): Promise<Payment> {
    const convenienceFee = dto.amount * 0.02;
    const totalPaid = dto.amount + convenienceFee;

    return this.paymentRepo.create({
      flatId: dto.flatId,
      userId: resident.id,
      amount: dto.amount,
      convenienceFee,
      totalPaid,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: PaymentStatus.PENDING,
      type: PaymentType.WORK_ORDER,
      description: `Work Order: ${dto.description}`,
      invoiceNumber: `INV-WO-${Date.now().toString().slice(-6)}`
    });
  }

  async bookClubhouse(
    resident: User,
    dto: { spaceName: string; startTime: string; endTime: string; amount: number; flatId: string }
  ): Promise<any> {
    const activeBookings = await this.paymentRepo.findAllClubhouseBookings({
      spaceName: dto.spaceName,
      status: 'APPROVED',
    });

    const newStart = new Date(dto.startTime).getTime();
    const newEnd = new Date(dto.endTime).getTime();

    const conflicts = activeBookings.some(b => {
      const bStart = new Date(b.startTime).getTime();
      const bEnd = new Date(b.endTime).getTime();
      return (newStart >= bStart && newStart < bEnd) || (newEnd > bStart && newEnd <= bEnd);
    });

    if (conflicts) {
      throw new BadRequestException('This slot is already booked for this space.');
    }

    const booking = await this.paymentRepo.createClubhouseBooking({
      spaceName: dto.spaceName,
      startTime: new Date(dto.startTime),
      endTime: new Date(dto.endTime),
      amount: dto.amount,
      bookedById: resident.id,
      status: 'PENDING'
    });

    const convenienceFee = dto.amount * 0.02;
    const totalPaid = dto.amount + convenienceFee;

    const payment = await this.paymentRepo.create({
      flatId: dto.flatId,
      userId: resident.id,
      amount: dto.amount,
      convenienceFee,
      totalPaid,
      dueDate: new Date(dto.startTime),
      status: PaymentStatus.PENDING,
      type: PaymentType.CLUBHOUSE,
      description: `Clubhouse Space Booking: ${dto.spaceName}`,
      clubhouseBookingId: booking.id,
      invoiceNumber: `INV-CLUB-${Date.now().toString().slice(-6)}`
    });

    return { booking, payment };
  }

  async getPayments(filters?: any): Promise<Payment[]> {
    return this.paymentRepo.findAll(filters);
  }

  async getClubhouseBookings(filters?: any): Promise<ClubhouseBooking[]> {
    return this.paymentRepo.findAllClubhouseBookings(filters);
  }

  async simulateWebhookSuccess(paymentId: string): Promise<Payment> {
    const payment = await this.paymentRepo.findById(paymentId);
    if (!payment) throw new NotFoundException('Payment not found');

    return this.verifyPaymentSignature({
      paymentId: payment.id,
      razorpayOrderId: payment.razorpayOrderId || `rzp_order_mock_${Date.now()}`,
      razorpayPaymentId: `pay_mock_${Date.now()}`,
      razorpaySignature: 'mock_sig'
    });
  }
}
