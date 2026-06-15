import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { IncidentRepository, UserRepository, FlatRepository } from '../database/database.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { Incident, IncidentPriority, IncidentStatus, Role, User, IncidentApproval, IncidentCategory } from '@prisma/client';

@Injectable()
export class IncidentsService implements OnModuleInit {
  constructor(
    private readonly incidentRepo: IncidentRepository,
    private readonly userRepo: UserRepository,
    private readonly flatRepo: FlatRepository,
    private readonly notificationsService: NotificationsService
  ) {}

  onModuleInit() {
    setInterval(() => this.checkP2Escalations(), 60000);
  }

  async createIncident(
    reporter: User,
    dto: {
      title: string;
      description: string;
      category: string;
      priority: IncidentPriority;
      flatId?: string;
      beforeImage?: string;
    }
  ): Promise<Incident> {
    let status: IncidentStatus = IncidentStatus.NEW;
    if (dto.priority === IncidentPriority.P1 || dto.priority === IncidentPriority.P2) {
      status = IncidentStatus.PENDING_APPROVAL;
    } else if (dto.priority === IncidentPriority.P3) {
      status = IncidentStatus.ASSIGNED;
    } else {
      status = IncidentStatus.NEW;
    }

    const incident = await this.incidentRepo.create({
      title: dto.title,
      description: dto.description,
      category: dto.category as any,
      priority: dto.priority,
      status,
      reporterId: reporter.id,
      flatId: dto.flatId || null,
      beforeImage: dto.beforeImage || null
    });

    if (dto.priority === IncidentPriority.P1) {
      await this.notifyP1Approvers(incident);
    } else if (dto.priority === IncidentPriority.P2) {
      await this.notifyP2BlockRep(incident);
    } else if (dto.priority === IncidentPriority.P3) {
      await this.autoAssignMaintenance(incident);
    }

    return incident;
  }

  async approveIncident(
    approver: User,
    incidentId: string,
    dto: { status: 'APPROVED' | 'REJECTED'; remarks?: string }
  ): Promise<Incident> {
    const incident = await this.incidentRepo.findById(incidentId);
    if (!incident) throw new NotFoundException('Incident not found');
    if (incident.status !== IncidentStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Incident is not pending approval');
    }

    if (incident.priority === IncidentPriority.P1) {
      const allowedRoles: Role[] = [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY];
      if (!allowedRoles.includes(approver.role)) {
        throw new BadRequestException('Only President, Secretary, or Joint Secretary can approve P1 incidents');
      }
    } else if (incident.priority === IncidentPriority.P2) {
      if (!incident.flatId) throw new BadRequestException('P2 incidents require a flat to identify the Block Representative');
      const flat = await this.flatRepo.findById(incident.flatId);
      if (!flat) throw new NotFoundException('Flat not found');

      const isBlockRep = approver.role === Role.BLOCK_REP;
      const adminRoles: Role[] = [Role.SUPER_ADMIN, Role.SECRETARY, Role.PRESIDENT];
      const isAdmin = adminRoles.includes(approver.role);
      
      if (!isBlockRep && !isAdmin) {
        throw new BadRequestException(`Only the Block Representative of ${flat.block} can approve this P2 incident`);
      }
    }

    await this.incidentRepo.createApproval({
      incidentId: incident.id,
      approverId: approver.id,
      role: approver.role,
      status: dto.status,
      remarks: dto.remarks || ''
    });

    let newStatus: IncidentStatus = incident.status;
    if (dto.status === 'APPROVED') {
      newStatus = IncidentStatus.APPROVED;
      await this.notificationsService.sendTelegramMessage(
        incident.reporter.telegramChatId || '', 
        `✅ Your P1/P2 Incident: <b>${incident.title}</b> has been APPROVED by ${approver.name}. Dispatching maintenance.`
      );
      await this.autoAssignMaintenance(incident);
    } else {
      newStatus = IncidentStatus.CLOSED;
      await this.notificationsService.sendTelegramMessage(
        incident.reporter.telegramChatId || '', 
        `❌ Your Incident: <b>${incident.title}</b> has been REJECTED. Remarks: ${dto.remarks || 'None'}`
      );
    }

    return this.incidentRepo.update(incident.id, { status: newStatus });
  }

  async updateStatus(
    staff: User,
    incidentId: string,
    dto: { status: IncidentStatus; notes?: string; afterImage?: string }
  ): Promise<Incident> {
    const incident = await this.incidentRepo.findById(incidentId);
    if (!incident) throw new NotFoundException('Incident not found');

    const updateFields: any = { status: dto.status };
    if (dto.afterImage) {
      updateFields.afterImage = dto.afterImage;
    }

    if (dto.status === IncidentStatus.RESOLVED) {
      const minutes = Math.round((Date.now() - new Date(incident.createdAt).getTime()) / 60000);
      updateFields.resolutionTime = minutes;
    }

    const updated = await this.incidentRepo.update(incidentId, updateFields);

    if (dto.notes) {
      await this.incidentRepo.createNote({
        incidentId,
        userId: staff.id,
        content: dto.notes
      });
    }

    if (incident.reporter.telegramChatId) {
      await this.notificationsService.sendTelegramMessage(
        incident.reporter.telegramChatId,
        `🔔 Incident status update: <b>${incident.title}</b> is now <b>${dto.status.replace('_', ' ')}</b>.`
      );
    }

    return updated;
  }

  async rateResolution(
    resident: User,
    incidentId: string,
    dto: { rating: number; comment?: string }
  ): Promise<Incident> {
    const incident = await this.incidentRepo.findById(incidentId);
    if (!incident) throw new NotFoundException('Incident not found');
    if (incident.reporterId !== resident.id) {
      throw new BadRequestException('Only the reporter of the incident can rate it');
    }

    return this.incidentRepo.update(incidentId, {
      rating: dto.rating,
      comment: dto.comment,
      status: IncidentStatus.CLOSED
    });
  }

  async reopenIncident(admin: User, incidentId: string): Promise<Incident> {
    const incident = await this.incidentRepo.findById(incidentId);
    if (!incident) throw new NotFoundException('Incident not found');
    
    const allowed: Role[] = [Role.SUPER_ADMIN, Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY];
    if (!allowed.includes(admin.role)) {
      throw new BadRequestException('Only committee members can reopen an incident');
    }

    return this.incidentRepo.update(incidentId, { status: IncidentStatus.IN_PROGRESS });
  }

  async getIncidents(filters?: any): Promise<Incident[]> {
    return this.incidentRepo.findAll(filters);
  }

  async getIncidentDetails(id: string): Promise<Incident> {
    const incident = await this.incidentRepo.findById(id);
    if (!incident) throw new NotFoundException('Incident not found');
    return incident;
  }

  private async notifyP1Approvers(incident: Incident) {
    const approvers = await this.userRepo.findAll({
      role: {
        in: [Role.PRESIDENT, Role.SECRETARY, Role.JOINT_SECRETARY]
      }
    });

    const alertMessage = `🚨 <b>CRITICAL P1 INCIDENT RAISED!</b>\n\nTitle: ${incident.title}\nDescription: ${incident.description}\nCategory: ${incident.category}\n\nImmediate approval required!`;

    for (const app of approvers) {
      if (app.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(app.telegramChatId, alertMessage);
      }
      await this.notificationsService.sendWhatsAppMessage(app.mobile, alertMessage);
    }
  }

  private async notifyP2BlockRep(incident: Incident) {
    if (!incident.flatId) return;
    const flat = await this.flatRepo.findById(incident.flatId);
    if (!flat) return;

    const blockReps = await this.userRepo.findAll({
      role: Role.BLOCK_REP
    });

    const alertMessage = `⚠️ <b>HIGH P2 INCIDENT RAISED for ${flat.block}!</b>\n\nTitle: ${incident.title}\nFlat: ${flat.flatNumber}\nCategory: ${incident.category}\n\nPlease approve or reject within 2 hours.`;

    for (const rep of blockReps) {
      if (rep.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(rep.telegramChatId, alertMessage);
      }
      await this.notificationsService.sendWhatsAppMessage(rep.mobile, alertMessage);
    }
  }

  /**
   * Helper: Auto assign incident to specialized staff teams
   * Category SECURITY -> SECURITY_STAFF
   * Category PEST_CONTROL, COMMON_AREA -> HOUSEKEEPING_STAFF
   * Category OTHER -> SUPER_ADMIN / SECRETARY
   * Plumbing, Electrical, Civil, Lift -> MAINTENANCE
   */
  private async autoAssignMaintenance(incident: Incident): Promise<void> {
    const fullInc = await this.incidentRepo.findById(incident.id);
    if (!fullInc) return;

    let targetRole: Role = Role.MAINTENANCE;

    if (fullInc.category === IncidentCategory.SECURITY) {
      targetRole = Role.SECURITY_STAFF;
    } else if (fullInc.category === IncidentCategory.PEST_CONTROL || fullInc.category === IncidentCategory.COMMON_AREA) {
      targetRole = Role.HOUSEKEEPING_STAFF;
    } else if (fullInc.category === IncidentCategory.OTHER) {
      targetRole = Role.SECRETARY;
    }

    const staffMembers = await this.userRepo.findAll({ role: targetRole });
    
    // Fallback to general maintenance if no specialized staff matches
    const finalAssigneeList = staffMembers.length > 0 ? staffMembers : await this.userRepo.findAll({ role: Role.MAINTENANCE });

    if (finalAssigneeList.length > 0) {
      const assignee = finalAssigneeList[0];
      await this.incidentRepo.update(fullInc.id, {
        assigneeId: assignee.id,
        status: IncidentStatus.IN_PROGRESS
      });

      const assignMsg = `🛠 <b>Job Assigned to ${targetRole.replace('_', ' ')}!</b>\n\nIncident: ${fullInc.title}\nCategory: ${fullInc.category}\nDescription: ${fullInc.description}`;

      if (assignee.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(assignee.telegramChatId, assignMsg);
      }
      // Notify reporters
      if (fullInc.reporter && fullInc.reporter.telegramChatId) {
        await this.notificationsService.sendTelegramMessage(
          fullInc.reporter.telegramChatId,
          `🛠 Your incident <b>${fullInc.title}</b> is being handled by ${assignee.name} (${targetRole.replace('_', ' ')}).`
        );
      }
    }
  }

  private async checkP2Escalations() {
    const pendingIncidents = await this.incidentRepo.findAll({
      priority: IncidentPriority.P2,
      status: IncidentStatus.PENDING_APPROVAL
    });

    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;

    for (const inc of pendingIncidents) {
      if (new Date(inc.createdAt).getTime() < twoHoursAgo) {
        const secretaries = await this.userRepo.findAll({ role: Role.SECRETARY });
        const escalationMsg = `⏳ <b>P2 ESCALATION ALERT!</b>\n\nIncident <b>${inc.title}</b> has been pending approval for more than 2 hours. Escalated to Secretary.`;

        for (const sec of secretaries) {
          if (sec.telegramChatId) {
            await this.notificationsService.sendTelegramMessage(sec.telegramChatId, escalationMsg);
          }
          await this.notificationsService.sendWhatsAppMessage(sec.mobile, escalationMsg);
        }

        await this.incidentRepo.update(inc.id, {
          title: `[ESCALATED] ${inc.title}`
        });
      }
    }
  }
}
