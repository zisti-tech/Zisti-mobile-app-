import type {
  PartnerSupportRepository,
  SosRequestRecord,
  SupportCategory,
  SupportTicketRecord,
  SupportTicketStatus,
} from '../../repositories/partnerSupportRepository';
import type { SosDispatchProvider } from '../../services/sosDispatchProvider';
import { AppError } from '../../types/errors';

const TICKET_RATE_WINDOW_MS = 15 * 60 * 1000;
const TICKET_MAX_PER_WINDOW = 5;

const VALID_TICKET_TRANSITIONS: Record<SupportTicketStatus, readonly SupportTicketStatus[]> = {
  OPEN: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED'],
  CLOSED: [],
};

function serializeTicket(t: SupportTicketRecord) {
  return {
    id: t.id,
    category: t.category,
    subject: t.subject,
    description: t.description,
    assignmentId: t.assignmentId,
    status: t.status,
    adminNotes: t.adminNotes,
    resolvedAt: t.resolvedAt?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

function serializeSos(s: SosRequestRecord) {
  return {
    id: s.id,
    assignmentId: s.assignmentId,
    latitude: s.latitude,
    longitude: s.longitude,
    note: s.note,
    status: s.status,
    providerDispatched: s.providerDispatched,
    providerReference: s.providerReference,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

export class PartnerSupportService {
  constructor(
    private readonly repo: PartnerSupportRepository,
    private readonly sosProvider: SosDispatchProvider,
    private readonly nowProvider: () => number = () => Date.now(),
  ) {}

  async createSupportTicket(params: {
    partnerId: string;
    category: SupportCategory;
    subject: string;
    description: string;
    assignmentId?: string;
  }) {
    const nowMs = this.nowProvider();
    const recentCount = await this.repo.countRecentTickets(
      params.partnerId,
      new Date(nowMs - TICKET_RATE_WINDOW_MS),
    );
    if (recentCount >= TICKET_MAX_PER_WINDOW) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Too many support tickets submitted recently. Please wait before submitting another.',
      );
    }

    const created = await this.repo.createTicket({
      partnerId: params.partnerId,
      category: params.category,
      subject: params.subject.trim(),
      description: params.description.trim(),
      assignmentId: params.assignmentId?.trim() || null,
    });

    await this.repo.recordSupportAudit({
      actorId: params.partnerId,
      actorRole: 'PARTNER',
      targetPartnerId: params.partnerId,
      action: 'PARTNER_SUPPORT_TICKET_CREATED',
      metadata: { ticketId: created.id, category: created.category },
    });

    return { ticket: serializeTicket(created) };
  }

  async listPartnerTickets(partnerId: string) {
    const tickets = await this.repo.listTicketsForPartner(partnerId);
    return { tickets: tickets.map(serializeTicket) };
  }

  async getPartnerTicketById(partnerId: string, ticketId: string) {
    const ticket = await this.repo.getTicketById(ticketId);
    if (!ticket) {
      throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
    }
    if (ticket.partnerId !== partnerId) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to view this ticket.');
    }
    return { ticket: serializeTicket(ticket) };
  }

  async adminListTickets(status?: SupportTicketStatus) {
    const tickets = await this.repo.listAllTickets(status);
    return { tickets: tickets.map(serializeTicket) };
  }

  async adminUpdateTicket(params: {
    adminId: string;
    ticketId: string;
    status: SupportTicketStatus;
    adminNotes?: string;
  }) {
    const existing = await this.repo.getTicketById(params.ticketId);
    if (!existing) {
      throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
    }
    const allowed = VALID_TICKET_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(params.status)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition ticket from ${existing.status} to ${params.status}.`,
      );
    }

    const updated = await this.repo.updateTicketStatus({
      ticketId: params.ticketId,
      status: params.status,
      adminId: params.adminId,
      adminNotes: params.adminNotes?.trim(),
      now: new Date(this.nowProvider()),
    });
    if (!updated) {
      throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
    }

    await this.repo.recordSupportAudit({
      actorId: params.adminId,
      actorRole: 'ADMIN',
      targetPartnerId: updated.partnerId,
      action: 'ADMIN_SUPPORT_TICKET_UPDATED',
      metadata: { ticketId: updated.id, status: updated.status },
    });

    return { ticket: serializeTicket(updated) };
  }

  async triggerSos(params: {
    partnerId: string;
    assignmentId?: string;
    latitude?: number;
    longitude?: number;
    note?: string;
  }) {
    if (
      (params.latitude !== undefined && params.longitude === undefined) ||
      (params.latitude === undefined && params.longitude !== undefined)
    ) {
      throw new AppError(
        400,
        'INVALID_COORDINATES',
        'Both latitude and longitude must be provided together.',
      );
    }
    if (params.latitude !== undefined && params.longitude !== undefined) {
      if (
        !Number.isFinite(params.latitude) ||
        !Number.isFinite(params.longitude) ||
        params.latitude < -90 ||
        params.latitude > 90 ||
        params.longitude < -180 ||
        params.longitude > 180 ||
        (params.latitude === 0 && params.longitude === 0)
      ) {
        throw new AppError(400, 'INVALID_COORDINATES', 'Invalid GPS coordinates.');
      }
    }

    const existingActive = await this.repo.getActiveSosForPartner(params.partnerId);
    if (existingActive) {
      throw new AppError(
        409,
        'ACTIVE_SOS_EXISTS',
        'An active SOS request is already recorded for your account.',
      );
    }

    let created = await this.repo.createSosRequest({
      partnerId: params.partnerId,
      assignmentId: params.assignmentId?.trim() || null,
      latitude: params.latitude ?? null,
      longitude: params.longitude ?? null,
      note: params.note?.trim() || null,
    });

    const dispatchRes = await this.sosProvider.dispatchSos({
      sosId: created.id,
      partnerId: params.partnerId,
      latitude: created.latitude,
      longitude: created.longitude,
    });

    await this.repo.recordSupportAudit({
      actorId: params.partnerId,
      actorRole: 'PARTNER',
      targetPartnerId: params.partnerId,
      action: 'PARTNER_SOS_REQUESTED',
      metadata: {
        sosId: created.id,
        providerDispatched: dispatchRes.ok,
      },
    });

    if (dispatchRes.ok) {
      created =
        (await this.repo.markSosDispatched({
          sosId: created.id,
          providerReference: dispatchRes.providerReference,
          now: new Date(this.nowProvider()),
        })) ?? created;

      return {
        sosRequest: serializeSos(created),
        providerDispatched: true,
        message: 'SOS request dispatched to emergency response provider.',
      };
    }

    return {
      sosRequest: serializeSos(created),
      providerDispatched: false,
      providerCode: dispatchRes.code,
      message: dispatchRes.message,
    };
  }

  async getActiveSos(partnerId: string) {
    const active = await this.repo.getActiveSosForPartner(partnerId);
    return { sosRequest: active ? serializeSos(active) : null };
  }

  async getSosById(partnerId: string, sosId: string) {
    const sos = await this.repo.getSosById(sosId);
    if (!sos) throw new AppError(404, 'SOS_NOT_FOUND', 'SOS request not found.');
    if (sos.partnerId !== partnerId) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to view this SOS request.');
    }
    return { sosRequest: serializeSos(sos) };
  }
}
