import type {
  PartnerNotificationRepository,
  PushPlatform,
} from '../../repositories/partnerNotificationRepository';
import type {
  PushNotificationMessage,
  PushProvider,
} from '../../services/pushProvider';
import { AppError } from '../../types/errors';

export function isValidPushToken(token: string): boolean {
  const trimmed = token.trim();
  return (
    /^ExponentPushToken\[[A-Za-z0-9_-]+\]$/.test(trimmed) ||
    /^ExpoPushToken\[[A-Za-z0-9_-]+\]$/.test(trimmed)
  );
}

export class PartnerNotificationService {
  constructor(
    private readonly repo: PartnerNotificationRepository,
    private readonly pushProvider: PushProvider,
    private readonly nowProvider: () => number = () => Date.now(),
  ) {}

  async registerToken(params: {
    partnerId: string;
    pushToken: string;
    platform: PushPlatform;
    deviceId?: string;
  }) {
    const cleanToken = params.pushToken.trim();
    if (!isValidPushToken(cleanToken)) {
      throw new AppError(400, 'INVALID_PUSH_TOKEN', 'Invalid Expo push token format.');
    }

    const saved = await this.repo.upsertPushToken({
      partnerId: params.partnerId,
      pushToken: cleanToken,
      platform: params.platform,
      deviceId: params.deviceId?.trim() || undefined,
    });

    return {
      registered: true,
      tokenId: saved.id,
      platform: saved.platform,
    };
  }

  async unregisterToken(params: { partnerId: string; pushToken?: string }) {
    if (params.pushToken?.trim()) {
      const removed = await this.repo.removePushToken({
        partnerId: params.partnerId,
        pushToken: params.pushToken.trim(),
      });
      return { removed };
    }
    await this.repo.removeAllTokensForPartner(params.partnerId);
    return { removed: true };
  }

  async getNotificationPreferences(partnerId: string) {
    const activeTokenCount = await this.repo.countActiveTokens(partnerId);
    return {
      offersEnabled: true,
      activeTokenCount,
    };
  }

  async notifyEligiblePartnersForOffer(assignmentId: string) {
    const offer = await this.repo.getOfferAssignment(assignmentId);
    if (!offer) {
      throw new AppError(404, 'OFFER_NOT_FOUND', 'Delivery offer not found.');
    }
    if (offer.status !== 'OFFERED') {
      return { notifiedCount: 0, skippedReason: 'OFFER_NOT_AVAILABLE' as const };
    }
    if (offer.offerExpiresAt && offer.offerExpiresAt.getTime() <= this.nowProvider()) {
      return { notifiedCount: 0, skippedReason: 'OFFER_EXPIRED' as const };
    }

    const targets = await this.repo.findEligibleTargetsForOffer(
      offer.id,
      offer.partnerId,
    );
    if (targets.length === 0) {
      return { notifiedCount: 0, skippedReason: 'NO_ELIGIBLE_PARTNERS' as const };
    }

    // Never include customer-sensitive details (name, phone, drop address) in push payloads
    const messages: PushNotificationMessage[] = targets.map((t) => ({
      to: t.pushToken,
      title: 'New Delivery Offer',
      body: `Pickup at ${offer.pickupName} • Est. payout ₹${offer.payoutAmount}`,
      data: {
        type: 'DELIVERY_OFFER',
        assignmentId: offer.id,
        orderId: offer.externalOrderId,
        pickupName: offer.pickupName,
        payoutAmount: offer.payoutAmount,
        expiresAt: offer.offerExpiresAt?.toISOString() ?? null,
      },
    }));

    const sendRes = await this.pushProvider.sendPushNotifications(messages);
    if (!sendRes.ok) {
      return {
        notifiedCount: 0,
        skippedReason: sendRes.code,
        message: sendRes.message,
      };
    }

    await this.repo.markOfferNotified(
      offer.id,
      targets.map((t) => t.partnerId),
    );

    return {
      notifiedCount: targets.length,
      ticketIds: sendRes.ticketIds,
    };
  }
}
