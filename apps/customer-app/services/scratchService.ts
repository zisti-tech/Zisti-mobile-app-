import type { RewardCodeRecord, ScratchCard } from '@zisti/shared';
import { getCustomerApiUrl } from '../utils/apiConfig';
import { customerApiRequest } from './apiClient';

export interface CloudScratchCardRecord {
  id: string;
  customerId?: string;
  cardNumber?: number;
  piecesUnlocked?: number;
  progress?: number;
  qualifyingOrderIds?: string[];
  status?: string;
  rewardCode?: RewardCodeRecord | null;
  code?: string | null;
  discountAmount?: number | null;
}

export type ScratchServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

export function mapCloudScratchCard(
  raw: CloudScratchCardRecord,
  customerId: string,
): ScratchCard {
  const normalizedStatus = (raw.status || 'LOCKED').toUpperCase();
  const status: ScratchCard['status'] =
    normalizedStatus === 'READY_TO_SCRATCH' || normalizedStatus === 'UNLOCKED'
      ? 'READY_TO_SCRATCH'
      : normalizedStatus === 'REDEEMED'
      ? 'REDEEMED'
      : normalizedStatus === 'AVAILABLE' ||
        normalizedStatus === 'SCRATCHED' ||
        normalizedStatus === 'CLAIMED'
      ? 'AVAILABLE'
      : 'LOCKED';

  return {
    id: raw.id,
    customerId: raw.customerId || customerId,
    cardNumber: Number(raw.cardNumber ?? 1),
    piecesUnlocked: Number(raw.piecesUnlocked ?? raw.progress ?? 0),
    qualifyingOrderIds: Array.isArray(raw.qualifyingOrderIds)
      ? raw.qualifyingOrderIds
      : [],
    status,
    rewardCode: raw.rewardCode ?? null,
  };
}

export const scratchService = {
  async fetchCurrent(customerId: string): Promise<
    ScratchServiceResult<{
      card: ScratchCard | null;
      cards: ScratchCard[];
      rewardCodes: RewardCodeRecord[];
    }>
  > {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Scratch rewards service is not configured yet.',
      };
    }

    const res = await customerApiRequest<{
      card?: CloudScratchCardRecord | null;
      currentCard?: CloudScratchCardRecord | null;
      cards?: CloudScratchCardRecord[];
      rewardCodes?: RewardCodeRecord[];
    }>('/scratch/current', {
      method: 'GET',
      auth: true,
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    const rawCard = res.data.card ?? res.data.currentCard ?? null;
    const mappedCard = rawCard ? mapCloudScratchCard(rawCard, customerId) : null;
    const mappedCards = Array.isArray(res.data.cards)
      ? res.data.cards.map((c) => mapCloudScratchCard(c, customerId))
      : mappedCard
      ? [mappedCard]
      : [];

    const rewardCodes = Array.isArray(res.data.rewardCodes)
      ? res.data.rewardCodes
      : [];

    return {
      ok: true,
      data: { card: mappedCard, cards: mappedCards, rewardCodes },
    };
  },

  async claimCard(params: {
    customerId: string;
    cardId?: string;
  }): Promise<ScratchServiceResult<{ rewardCode: RewardCodeRecord }>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Scratch claim service is not configured yet.',
      };
    }

    const res = await customerApiRequest<{
      rewardCode?: RewardCodeRecord;
      code?: string;
      discountAmount?: number;
      minOrderValue?: number;
      title?: string;
    }>('/scratch/claim', {
      method: 'POST',
      auth: true,
      body: params.cardId ? { cardId: params.cardId } : {},
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    if (res.data.rewardCode && res.data.rewardCode.code) {
      return { ok: true, data: { rewardCode: res.data.rewardCode } };
    }

    if (res.data.code) {
      const amount = Number(res.data.discountAmount ?? 0);
      return {
        ok: true,
        data: {
          rewardCode: {
            id: `rc-${res.data.code}`,
            code: res.data.code,
            customerId: params.customerId,
            scratchCardId: params.cardId || 'cloud-card',
            title: res.data.title || `Flat ₹${amount} OFF`,
            discountAmount: amount,
            minOrderValue: Number(res.data.minOrderValue ?? 199),
            status: 'ACTIVE',
            createdAt: new Date().toISOString(),
          },
        },
      };
    }

    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Server did not return a valid reward code.',
    };
  },

  async validateRewardCode(params: {
    code: string;
    orderAmount?: number;
  }): Promise<
    ScratchServiceResult<{ valid: boolean; code: string; discountAmount: number }>
  > {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Scratch validation service is not configured yet.',
      };
    }

    const normalized = params.code.trim().toUpperCase();
    const res = await customerApiRequest<{
      valid?: boolean;
      code?: string;
      discountAmount?: number;
    }>('/scratch/validate', {
      method: 'POST',
      auth: true,
      body: {
        code: normalized,
        ...(typeof params.orderAmount === 'number'
          ? { orderAmount: params.orderAmount }
          : {}),
      },
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    return {
      ok: true,
      data: {
        valid: res.data.valid !== false,
        code: res.data.code || normalized,
        discountAmount: Number(res.data.discountAmount ?? 0),
      },
    };
  },
};
