import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { MeetingMinutesRepository, UserRepository } from '../database/database.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { MeetingMinutes, User, Role } from '@prisma/client';

@Injectable()
export class MinutesService {
  constructor(
    private readonly minutesRepo: MeetingMinutesRepository,
    private readonly userRepo: UserRepository,
    private readonly notificationsService: NotificationsService
  ) {}

  async createMinutes(
    admin: User,
    dto: {
      title: string;
      type: 'EC' | 'GBM';
      meetingDate: string;
      pdfUrl: string;
      summary: string;
    }
  ): Promise<MeetingMinutes> {
    // Enforce admin role
    const allowed: Role[] = [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY];
    if (!allowed.includes(admin.role)) {
      throw new BadRequestException('Only committee members can upload meeting minutes');
    }

    const minutes = await this.minutesRepo.create({
      title: dto.title,
      type: dto.type,
      meetingDate: new Date(dto.meetingDate),
      pdfUrl: dto.pdfUrl,
      summary: dto.summary
    });

    // Broadcast alert automatically to all residents
    await this.notifyResidentsOfMinutes(minutes);

    return minutes;
  }

  async getAllMinutes(type?: string): Promise<MeetingMinutes[]> {
    const filters: any = {};
    if (type) filters.type = type;
    return this.minutesRepo.findAll(filters);
  }

  async getMinutesById(id: string): Promise<MeetingMinutes> {
    const minutes = await this.minutesRepo.findById(id);
    if (!minutes) throw new NotFoundException('Meeting minutes not found');
    return minutes;
  }

  private async notifyResidentsOfMinutes(minutes: MeetingMinutes) {
    const residents = await this.userRepo.findAll({ status: 'APPROVED' });
    const alertMessage = `📝 <b>New Meeting Minutes Uploaded!</b>\n\nTitle: <b>${minutes.title}</b>\nType: ${minutes.type}\nMeeting Date: ${new Date(minutes.meetingDate).toLocaleDateString()}\n\nSummary:\n${minutes.summary}\n\nYou can read details and view files in the portal.`;

    for (const resident of residents) {
      if (resident.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(resident.telegramChatId, alertMessage);
      } else {
        await this.notificationsService.sendWhatsAppMessage(resident.mobile, alertMessage);
      }
    }
  }
}
