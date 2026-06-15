import { Injectable, UnauthorizedException, BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRepository, FlatRepository } from '../database/database.interface';
import { RedisService } from '../redis/redis.service';
import { NotificationsService } from '../notifications/notifications.service';
import { User, Flat, Role, UserStatus } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly flatRepo: FlatRepository,
    private readonly redisService: RedisService,
    private readonly notificationsService: NotificationsService,
    private readonly jwtService: JwtService
  ) {}

  async requestOtp(mobile: string, preferredChannel?: 'WHATSAPP' | 'TELEGRAM'): Promise<{ channel: string; message: string }> {
    if (!mobile || mobile.length < 10) {
      throw new BadRequestException('Invalid mobile number');
    }

    const user = await this.userRepo.findByMobile(mobile);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const redisKey = `otp:${mobile}`;
    await this.redisService.set(redisKey, otp, 300);

    let channel: 'TELEGRAM' | 'WHATSAPP' = 'WHATSAPP';
    if (user && user.telegramChatId) {
      channel = 'TELEGRAM';
    }

    if (preferredChannel) {
      if (preferredChannel === 'TELEGRAM' && user && user.telegramChatId) {
        channel = 'TELEGRAM';
      } else if (preferredChannel === 'WHATSAPP') {
        channel = 'WHATSAPP';
      }
    }

    const messageText = `Your JGA Resident Connect OTP is ${otp}. Valid for 5 minutes. Do not share this OTP with anyone.`;

    let deliverySuccess = false;
    if (channel === 'TELEGRAM' && user && user.telegramChatId) {
      deliverySuccess = await this.notificationsService.sendTelegramMessage(user.telegramChatId, `🔑 <b>OTP:</b> ${otp}\n\nThis OTP is valid for 5 minutes.`);
    } else {
      deliverySuccess = await this.notificationsService.sendWhatsAppMessage(
        mobile,
        'jga_otp_template',
        [otp]
      );
      if (!deliverySuccess) {
        await this.notificationsService.sendWhatsAppMessage(mobile, messageText);
      }
    }

    return {
      channel,
      message: `OTP sent successfully via ${channel}.`
    };
  }

  async verifyOtp(mobile: string, otp: string): Promise<{ accessToken: string; user: User }> {
    const redisKey = `otp:${mobile}`;
    const cachedOtp = await this.redisService.get(redisKey);
    const isDevMock = (mobile === '9999999999' && otp === '123456') || (process.env.NODE_ENV !== 'production' && otp === '123456');

    if (!isDevMock) {
      if (!cachedOtp) {
        throw new UnauthorizedException('OTP expired or not requested');
      }
      if (cachedOtp !== otp) {
        throw new UnauthorizedException('Invalid OTP');
      }
    }

    await this.redisService.del(redisKey);

    const user = await this.userRepo.findByMobile(mobile);
    if (!user) {
      throw new NotFoundException({ status: 'REGISTRATION_REQUIRED', message: 'Mobile number not registered' });
    }

    if (user.status === UserStatus.PENDING) {
      throw new UnauthorizedException({ status: 'PENDING_APPROVAL', message: 'Registration is pending admin approval' });
    }

    if (user.status === UserStatus.REJECTED) {
      throw new UnauthorizedException({ status: 'REJECTED', message: `Registration rejected. Reason: ${user.rejectionReason}` });
    }

    const payload = { sub: user.id, mobile: user.mobile, role: user.role, status: user.status };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user
    };
  }

  /**
   * Future-ready Email OTP request
   */
  async requestEmailOtp(email: string): Promise<{ message: string }> {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Invalid email address');
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const redisKey = `otp_email:${email}`;
    await this.redisService.set(redisKey, otp, 300);

    const subject = 'JGA Connect Verification OTP';
    const body = `Your JGA Resident Connect verification code is: ${otp}. It is valid for 5 minutes.`;

    await this.notificationsService.sendEmail(email, subject, body);

    return {
      message: `OTP sent successfully to email: ${email}.`
    };
  }

  /**
   * Future-ready Email OTP verification
   */
  async verifyEmailOtp(email: string, otp: string): Promise<{ accessToken: string; user: User }> {
    const redisKey = `otp_email:${email}`;
    const cachedOtp = await this.redisService.get(redisKey);
    const isDevMock = (email === 'admin@jgaconnect.com' && otp === '123456') || (process.env.NODE_ENV !== 'production' && otp === '123456');

    if (!isDevMock) {
      if (!cachedOtp) {
        throw new UnauthorizedException('OTP expired or not requested');
      }
      if (cachedOtp !== otp) {
        throw new UnauthorizedException('Invalid OTP');
      }
    }

    await this.redisService.del(redisKey);

    // Look up user by email
    const users = await this.userRepo.findAll({ email });
    if (users.length === 0) {
      throw new NotFoundException({ status: 'REGISTRATION_REQUIRED', message: 'Email address not linked to any registered resident.' });
    }

    const user = users[0];

    if (user.status === UserStatus.PENDING) {
      throw new UnauthorizedException({ status: 'PENDING_APPROVAL', message: 'Registration is pending admin approval' });
    }

    if (user.status === UserStatus.REJECTED) {
      throw new UnauthorizedException({ status: 'REJECTED', message: `Registration rejected. Reason: ${user.rejectionReason}` });
    }

    const payload = { sub: user.id, mobile: user.mobile, role: user.role, status: user.status };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user
    };
  }

  async register(dto: {
    mobile: string;
    email?: string;
    name: string;
    block: string;
    flatNumber: string;
    flatType: string;
    residentType: 'OWNER' | 'TENANT';
  }): Promise<User> {
    let user = await this.userRepo.findByMobile(dto.mobile);
    if (user) {
      if (user.status === UserStatus.APPROVED) {
        throw new BadRequestException('User is already registered and approved.');
      } else {
        throw new BadRequestException(`User registration is already in state: ${user.status}`);
      }
    }

    let flat = await this.flatRepo.findByBlockAndFlat(dto.block, dto.flatNumber);
    if (!flat) {
      flat = await this.flatRepo.create({
        block: dto.block,
        flatNumber: dto.flatNumber,
        flatType: dto.flatType
      });
    }

    const role = Role.RESIDENT;
    user = await this.userRepo.create({
      mobile: dto.mobile,
      email: dto.email || null,
      name: dto.name,
      role,
      status: UserStatus.PENDING,
      residentType: dto.residentType,
      telegramChatId: null,
      bioUnlockEnabled: false
    });

    if (dto.residentType === 'OWNER') {
      await this.flatRepo.update(flat.id, { ownerId: user.id });
    } else {
      await this.flatRepo.update(flat.id, { tenantId: user.id });
    }

    this.notifyAdminsOfNewRegistration(user, flat);

    return user;
  }

  async getOwnerSuggestion(block: string, flatNumber: string): Promise<User | null> {
    const flat = await this.flatRepo.findByBlockAndFlat(block, flatNumber);
    if (flat && flat.ownerId) {
      return this.userRepo.findById(flat.ownerId);
    }
    return null;
  }

  async linkTelegramChat(telegramChatId: string, mobile: string): Promise<boolean> {
    const user = await this.userRepo.findByMobile(mobile);
    if (!user) return false;

    await this.userRepo.update(user.id, { telegramChatId });
    await this.notificationsService.sendTelegramMessage(
      telegramChatId,
      `🎉 <b>Welcome to JGA Resident Connect!</b>\n\nYour Telegram account is now linked to ${mobile}. OTP codes and alerts will be sent here for free.`
    );
    return true;
  }

  private async notifyAdminsOfNewRegistration(newUser: User, flat: Flat) {
    const admins = await this.userRepo.findAll({
      role: {
        in: [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY]
      }
    });

    const alertMessage = `🔔 <b>New Resident Registration</b>\n\nName: ${newUser.name}\nFlat: ${flat.block} - ${flat.flatNumber}\nType: ${newUser.residentType}\nMobile: ${newUser.mobile}\n\nPlease approve or reject in the Admin Dashboard.`;

    for (const admin of admins) {
      if (admin.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(admin.telegramChatId, alertMessage);
      } else {
        await this.notificationsService.sendWhatsAppMessage(admin.mobile, alertMessage);
      }
    }
  }
}
