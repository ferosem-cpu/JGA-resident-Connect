import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { BroadcastRepository, UserRepository, FlatRepository, BroadcastDetails } from '../database/database.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { Broadcast, BroadcastDelivery, User, Role } from '@prisma/client';

@Injectable()
export class BroadcastsService {
  constructor(
    private readonly broadcastRepo: BroadcastRepository,
    private readonly userRepo: UserRepository,
    private readonly flatRepo: FlatRepository,
    private readonly notificationsService: NotificationsService
  ) {}

  async createBroadcast(
    sender: User,
    dto: {
      title: string;
      message: string;
      audienceType: 'ALL' | 'BLOCK' | 'FLAT' | 'ROLE';
      targetBlock?: string;
      targetFlat?: string;
      targetRole?: Role;
      channels: string[];
      attachmentUrl?: string;
    }
  ): Promise<Broadcast> {
    this.validateBroadcastPermission(sender, dto);

    const recipients = await this.resolveRecipients(dto);
    if (recipients.length === 0) {
      throw new BadRequestException('Target audience resolved to 0 active residents');
    }

    const broadcast = await this.broadcastRepo.create({
      title: dto.title,
      message: dto.message,
      senderId: sender.id,
      audienceType: dto.audienceType,
      targetBlock: dto.targetBlock || null,
      targetFlat: dto.targetFlat || null,
      targetRole: dto.targetRole || null,
      channels: dto.channels,
      attachmentUrl: dto.attachmentUrl || null,
      status: 'SENT'
    });

    const formattedMessage = `📢 <b>${dto.title}</b>\n\n${dto.message}`;

    for (const recipient of recipients) {
      for (const channel of dto.channels) {
        let success = false;
        let failedReason = '';

        try {
          if (channel === 'TELEGRAM') {
            if (recipient.telegramChatId) {
              success = await this.notificationsService.sendTelegramMessage(recipient.telegramChatId, formattedMessage);
              if (!success) failedReason = 'Telegram API error';
            } else {
              failedReason = 'Telegram not linked';
            }
          } else if (channel === 'WHATSAPP') {
            success = await this.notificationsService.sendWhatsAppMessage(recipient.mobile, formattedMessage);
            if (!success) failedReason = 'WhatsApp API error';
          } else if (channel === 'PUSH') {
            success = await this.notificationsService.sendPushNotification(
              `token_mock_${recipient.id}`,
              dto.title,
              dto.message
            );
            if (!success) failedReason = 'FCM delivery failed';
          }
        } catch (err: any) {
          failedReason = err.message;
        }

        await this.broadcastRepo.createDelivery({
          broadcastId: broadcast.id,
          recipientId: recipient.id,
          channel,
          status: success ? 'DELIVERED' : 'FAILED',
          failedReason: success ? null : failedReason
        });
      }
    }

    return broadcast;
  }

  async resendToFailed(broadcastId: string): Promise<{ success: boolean; count: number }> {
    const broadcast = await this.broadcastRepo.findById(broadcastId);
    if (!broadcast) throw new NotFoundException('Broadcast not found');

    const deliveries = await this.broadcastRepo.findDeliveries(broadcastId);
    const failedDeliveries = deliveries.filter(d => d.status === 'FAILED');
    let resendCount = 0;

    const formattedMessage = `📢 <b>${broadcast.title}</b>\n\n${broadcast.message}`;

    for (const del of failedDeliveries) {
      let success = false;
      const recipient = del.recipient;

      if (del.channel === 'TELEGRAM' && recipient.telegramChatId) {
        success = await this.notificationsService.sendTelegramMessage(recipient.telegramChatId, formattedMessage);
      } else if (del.channel === 'WHATSAPP') {
        success = await this.notificationsService.sendWhatsAppMessage(recipient.mobile, formattedMessage);
      } else if (del.channel === 'PUSH') {
        success = await this.notificationsService.sendPushNotification(
          `token_mock_${recipient.id}`,
          broadcast.title,
          broadcast.message
        );
      }

      if (success) {
        resendCount++;
      }
    }

    return { success: true, count: resendCount };
  }

  async getBroadcasts(filters?: any): Promise<Broadcast[]> {
    return this.broadcastRepo.findAll(filters);
  }

  async getBroadcastDetails(id: string): Promise<BroadcastDetails | null> {
    return this.broadcastRepo.findById(id);
  }

  private async resolveRecipients(dto: {
    audienceType: 'ALL' | 'BLOCK' | 'FLAT' | 'ROLE';
    targetBlock?: string;
    targetFlat?: string;
    targetRole?: Role;
  }): Promise<User[]> {
    let users = await this.userRepo.findAll({ status: 'APPROVED' });

    if (dto.audienceType === 'ROLE' && dto.targetRole) {
      users = users.filter(u => u.role === dto.targetRole);
    } else if (dto.audienceType === 'BLOCK' && dto.targetBlock) {
      const flats = await this.flatRepo.findAll({ block: dto.targetBlock });
      const targetUserIds = new Set<string>();
      flats.forEach(f => {
        if (f.ownerId) targetUserIds.add(f.ownerId);
        if (f.tenantId) targetUserIds.add(f.tenantId);
      });
      users = users.filter(u => targetUserIds.has(u.id));
    } else if (dto.audienceType === 'FLAT' && dto.targetBlock && dto.targetFlat) {
      const flat = await this.flatRepo.findByBlockAndFlat(dto.targetBlock, dto.targetFlat);
      const targetUserIds = new Set<string>();
      if (flat) {
        if (flat.ownerId) targetUserIds.add(flat.ownerId);
        if (flat.tenantId) targetUserIds.add(flat.tenantId);
      }
      users = users.filter(u => targetUserIds.has(u.id));
    }

    return users;
  }

  private validateBroadcastPermission(
    sender: User,
    dto: { audienceType: string; targetBlock?: string }
  ) {
    if (sender.role === Role.SUPER_ADMIN) return;
    if (sender.role === Role.PRESIDENT || sender.role === Role.SECRETARY) {
      if (dto.audienceType === 'ROLE') throw new BadRequestException('President/Secretary cannot target roles');
      return;
    }
    if (sender.role === Role.JOINT_SECRETARY) {
      return;
    }
    if (sender.role === Role.BLOCK_REP) {
      if (dto.audienceType !== 'BLOCK') {
        throw new BadRequestException('Block Representatives can only broadcast to block audiences');
      }
      return;
    }

    throw new BadRequestException('This role does not have permissions to compose broadcasts');
  }
}
