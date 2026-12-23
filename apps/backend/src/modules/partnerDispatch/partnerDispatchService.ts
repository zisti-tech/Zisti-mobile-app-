import type {
  DeliveryAssignmentRecord,
  ExternalAssignmentInput,
  PartnerDispatchRepository,
} from '../../repositories/partnerDispatchRepository';
import { AppError } from '../../types/errors';

export interface SystemIntegrationAuth {
  configured: boolean;
  authorized: boolean;
}

function serializeAssignment(a: DeliveryAssignmentRecord, nowMs: number) {
  const expiresInSeconds = a.offerExpiresAt
    ? Math.max(0, Math.floor((a.offerExpiresAt.getTime() - nowMs) / 1000))
    : null;

  return {
    id: a.id,
    orderId: a.externalOrderId,
    externalRestaurantId: a.externalRestaurantId,
    partnerId: a.partnerId,
    pickupRestaurant: a.pickupName,
    pickupAddress: a.pickupAddress,
    pickupCoords:
      a.pickupLat !== null && a.pickupLng !== null
        ? { latitude: a.pickupLat, longitude: a.pickupLng }
        : undefined,
    dropAddress: a.dropAddress,
    dropCoords:
      a.dropLat !== null && a.dropLng !== null
        ? { latitude: a.dropLat, longitude: a.dropLng }
        : undefined,
    payout: a.payoutAmount,
    status: a.status,
    offerExpiresAt: a.offerExpiresAt?.toISOString() ?? null,
    expiresInSeconds,
    acceptedAt: a.acceptedAt?.toISOString() ?? null,
  };
}

export class PartnerDispatchService {
  constructor(
    private readonly repo: PartnerDispatchRepository,
    private readonly nowProvider: () => number = () => Date.now(),
  ) {}

  async getAvailability(partnerId: string) {
    const avail = await this.repo.getPartnerAvailability(partnerId);
    if (!avail) {
      throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner account not found.');
    }
    return {
      isOnline: avail.isOnline,
      accountStatus: avail.accountStatus,
      updatedAt: avail.updatedAt.toISOString(),
    };
  }

  async setAvailability(partnerId: string, isOnline: boolean) {
    const current = await this.repo.getPartnerAvailability(partnerId);
    if (!current) {
      throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner account not found.');
    }
    if (current.accountStatus === 'SUSPENDED' || current.accountStatus === 'REJECTED') {
      throw new AppError(
        403,
        'ACCOUNT_RESTRICTED',
        'Your partner account is restricted from changing duty availability.',
      );
    }
    if (current.accountStatus !== 'APPROVED') {
      throw new AppError(
        403,
        'PARTNER_NOT_APPROVED',
        'Only approved delivery partners can go online.',
      );
    }

    const updated = await this.repo.setPartnerAvailability(partnerId, isOnline);
    if (!updated) {
      throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner account not found.');
    }
    return {
      isOnline: updated.isOnline,
      accountStatus: updated.accountStatus,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  /**
   * Internal boundary for receiving delivery-ready jobs from external Customer/Restaurant
   * cloud systems once integration credentials are configured.
   */
  async receiveExternalAssignment(
    input: ExternalAssignmentInput,
    systemAuth: SystemIntegrationAuth,
  ) {
    if (!systemAuth.configured) {
      throw new AppError(
        503,
        'INTEGRATION_UNCONFIGURED',
        'External Customer/Restaurant dispatch integration credentials are not configured yet.',
      );
    }
    if (!systemAuth.authorized) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid system integration credentials.');
    }
    if (!input.externalOrderId.trim() || !input.externalRestaurantId.trim()) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'externalOrderId and externalRestaurantId are required.',
      );
    }

    const { assignment, created } = await this.repo.createExternalAssignmentIdempotent(input);
    return {
      created,
      assignment: serializeAssignment(assignment, this.nowProvider()),
    };
  }

  async listAvailableOffers(partnerId: string) {
    const avail = await this.repo.getPartnerAvailability(partnerId);
    if (!avail) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (avail.accountStatus !== 'APPROVED') {
      throw new AppError(403, 'PARTNER_NOT_APPROVED', 'Partner approval required.');
    }
    if (!avail.isOnline) {
      return { offers: [] };
    }

    const nowMs = this.nowProvider();
    const offers = await this.repo.listAvailableOffers(partnerId, new Date(nowMs));
    return {
      offers: offers.map((o) => serializeAssignment(o, nowMs)),
    };
  }

  async getOfferById(partnerId: string, offerId: string) {
    const offer = await this.repo.getAssignmentById(offerId);
    if (!offer) {
      throw new AppError(404, 'OFFER_NOT_FOUND', 'Delivery offer not found.');
    }
    if (offer.partnerId && offer.partnerId !== partnerId) {
      throw new AppError(403, 'FORBIDDEN', 'This offer is not assigned to your account.');
    }
    return {
      offer: serializeAssignment(offer, this.nowProvider()),
    };
  }

  async acceptOffer(partnerId: string, offerId: string) {
    const avail = await this.repo.getPartnerAvailability(partnerId);
    if (!avail) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (avail.accountStatus !== 'APPROVED') {
      throw new AppError(
        403,
        'PARTNER_NOT_APPROVED',
        'Only approved delivery partners can accept delivery offers.',
      );
    }
    if (!avail.isOnline) {
      throw new AppError(
        409,
        'PARTNER_OFFLINE',
        'You must be online to accept delivery offers.',
      );
    }

    const nowMs = this.nowProvider();
    const accepted = await this.repo.acceptOfferAtomically({
      offerId,
      partnerId,
      now: new Date(nowMs),
    });

    return {
      assignment: serializeAssignment(accepted, nowMs),
    };
  }

  async rejectOffer(partnerId: string, offerId: string, reason?: string) {
    const avail = await this.repo.getPartnerAvailability(partnerId);
    if (!avail) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (avail.accountStatus !== 'APPROVED') {
      throw new AppError(403, 'PARTNER_NOT_APPROVED', 'Partner approval required.');
    }

    const nowMs = this.nowProvider();
    const rejected = await this.repo.rejectOffer({
      offerId,
      partnerId,
      reason,
      now: new Date(nowMs),
    });

    return {
      rejected: true,
      offerId: rejected.id,
    };
  }

  async getActiveAssignment(partnerId: string) {
    const active = await this.repo.getActiveAssignmentForPartner(partnerId);
    return {
      assignment: active ? serializeAssignment(active, this.nowProvider()) : null,
    };
  }

  async listDeliveryHistory(params: {
    partnerId: string;
    status?: 'DELIVERED' | 'CANCELLED';
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }) {
    const safeLimit = Math.min(Math.max(1, params.limit ?? 20), 50);
    const safePage = Math.max(1, params.page ?? 1);
    const offset = (safePage - 1) * safeLimit;

    const fromDate = params.from ? new Date(params.from) : undefined;
    const toDate = params.to ? new Date(params.to) : undefined;
    if (fromDate && Number.isNaN(fromDate.getTime())) {
      throw new AppError(400, 'INVALID_DATE', 'Invalid from date parameter.');
    }
    if (toDate && Number.isNaN(toDate.getTime())) {
      throw new AppError(400, 'INVALID_DATE', 'Invalid to date parameter.');
    }

    const { items, total } = await this.repo.listDeliveryHistoryForPartner({
      partnerId: params.partnerId,
      status: params.status,
      from: fromDate,
      to: toDate,
      limit: safeLimit,
      offset,
    });

    const dateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' });

    return {
      page: safePage,
      limit: safeLimit,
      total,
      deliveries: items.map((item) => {
        const ts = item.completedAt ?? item.updatedAt;
        return {
          id: item.id,
          orderId: item.externalOrderId.startsWith('#')
            ? item.externalOrderId
            : `#${item.externalOrderId}`,
          pickup: item.pickupName,
          drop: item.dropAddress,
          amount: item.status === 'CANCELLED' ? 0 : item.payoutAmount,
          status: item.status === 'CANCELLED' ? ('CANCELLED' as const) : ('COMPLETED' as const),
          date: dateFmt.format(ts),
          time: timeFmt.format(ts),
          completedAt: ts.toISOString(),
        };
      }),
    };
  }
}
