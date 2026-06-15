import { Controller, Post, Get, Body, Param, UseGuards, Query, Req, HttpStatus, HttpCode } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role, PaymentStatus, PaymentType } from '@prisma/client';

@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('generate-dues')
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY)
  async generateMonthlyDues(
    @Body() dto: {
      dueDate: string;
      description: string;
      flatRates: Record<string, number>;
    }
  ) {
    return this.paymentsService.generateMonthlyMaintenanceDues(dto);
  }

  @Post(':id/checkout')
  @HttpCode(HttpStatus.OK)
  async initiateCheckout(@Param('id') id: string) {
    return this.paymentsService.initiateCheckout(id);
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verifyPaymentSignature(
    @Body() dto: {
      paymentId: string;
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }
  ) {
    return this.paymentsService.verifyPaymentSignature(dto);
  }

  @Post(':id/manual')
  @Roles(Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY)
  async recordManualPayment(
    @Param('id') id: string,
    @Body() dto: { paymentMode: string; remarks: string }
  ) {
    return this.paymentsService.recordManualPayment(id, dto);
  }

  @Post('work-order')
  async raiseWorkOrder(
    @Req() req: any,
    @Body() dto: { description: string; amount: number; flatId: string }
  ) {
    return this.paymentsService.raiseWorkOrder(req.user, dto);
  }

  @Post('book-clubhouse')
  async bookClubhouse(
    @Req() req: any,
    @Body() dto: { spaceName: string; startTime: string; endTime: string; amount: number; flatId: string }
  ) {
    return this.paymentsService.bookClubhouse(req.user, dto);
  }

  @Get()
  async getPayments(
    @Query('status') status?: PaymentStatus,
    @Query('type') type?: PaymentType,
    @Query('flatId') flatId?: string,
    @Query('userId') userId?: string
  ) {
    const filters: any = {};
    if (status) filters.status = status;
    if (type) filters.type = type;
    if (flatId) filters.flatId = flatId;
    if (userId) filters.userId = userId;

    return this.paymentsService.getPayments(filters);
  }

  @Get('clubhouse')
  async getClubhouseBookings(
    @Query('spaceName') spaceName?: string,
    @Query('status') status?: string
  ) {
    const filters: any = {};
    if (spaceName) filters.spaceName = spaceName;
    if (status) filters.status = status;

    return this.paymentsService.getClubhouseBookings(filters);
  }

  /**
   * Mock payment executor for dev environment testing (bypasses Razorpay check)
   */
  @Post(':id/mock-pay')
  @HttpCode(HttpStatus.OK)
  async simulateWebhookSuccess(@Param('id') id: string) {
    return this.paymentsService.simulateWebhookSuccess(id);
  }
}
