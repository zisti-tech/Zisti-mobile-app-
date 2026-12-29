import { create } from 'zustand';
import { QualifyingOrderRecord, RewardCodeRecord, ScratchCard } from '@zisti/shared';
import { scratchService } from '../services/scratchService';
import { getCustomerApiUrl } from '../utils/apiConfig';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const QUALIFYING_MIN_AMOUNT = 200;
const QUALIFYING_STATUSES = new Set(['DELIVERED', 'COMPLETED']);

function generateUniqueCode(existingCodes: Record<string, RewardCodeRecord>): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 5; i += 1) {
      suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    const code = `ZISTI-${suffix}`;
    if (!existingCodes[code]) {
      return code;
    }
  }
  return `ZISTI-${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

interface QualifyResult {
  qualified: boolean;
  duplicate?: boolean;
  reason?: string;
  pieceUnlocked?: number;
  cardReadyToScratch?: boolean;
}

interface ScratchResult {
  success: boolean;
  error?: string;
  rewardCode?: RewardCodeRecord;
}

interface RedeemResult {
  success: boolean;
  error?: string;
  discountAmount?: number;
  rewardCode?: RewardCodeRecord;
}

interface RewardsState {
  cardsByCustomer: Record<string, ScratchCard[]>;
  qualifyingOrders: Record<string, QualifyingOrderRecord>;
  rewardCodes: Record<string, RewardCodeRecord>;
  inFlightLocks: Record<string, boolean>;
  isLoadingRewards: boolean;
  isClaimingReward: boolean;
  rewardsError: string | null;

  ensureCustomer: (customerId: string) => ScratchCard[];
  getCurrentCard: (customerId: string) => ScratchCard;
  getCards: (customerId: string) => ScratchCard[];
  getRewardCodes: (customerId: string) => RewardCodeRecord[];
  loadCloudScratchState: (customerId: string) => Promise<void>;
  claimCloudScratchCard: (customerId: string, cardId: string) => Promise<ScratchResult>;
  qualifyOrder: (params: {
    customerId: string;
    orderId: string;
    orderAmount: number;
    orderStatus: string;
  }) => QualifyResult;
  scratchCard: (customerId: string, cardId: string) => ScratchResult;
  redeemCode: (params: {
    customerId: string;
    code: string;
    orderReference?: string;
    orderAmount?: number;
  }) => RedeemResult;
}

const SEEDED_CUSTOMER = 'cust-101';

const INITIAL_CARDS: Record<string, ScratchCard[]> = {
  [SEEDED_CUSTOMER]: [
    {
      id: `card-${SEEDED_CUSTOMER}-1`,
      customerId: SEEDED_CUSTOMER,
      cardNumber: 1,
      piecesUnlocked: 2,
      qualifyingOrderIds: ['Z123401', 'Z123402'],
      status: 'LOCKED',
      rewardCode: null,
    },
  ],
};

const INITIAL_QUALIFYING_ORDERS: Record<string, QualifyingOrderRecord> = {
  Z123401: {
    orderId: 'Z123401',
    customerId: SEEDED_CUSTOMER,
    orderAmount: 299,
    orderStatus: 'DELIVERED',
    scratchCardId: `card-${SEEDED_CUSTOMER}-1`,
    pieceNumber: 1,
    qualifiedAt: '2026-12-14T13:15:00.000Z',
  },
  Z123402: {
    orderId: 'Z123402',
    customerId: SEEDED_CUSTOMER,
    orderAmount: 488,
    orderStatus: 'DELIVERED',
    scratchCardId: `card-${SEEDED_CUSTOMER}-1`,
    pieceNumber: 2,
    qualifiedAt: '2026-12-15T20:45:00.000Z',
  },
};

const EMPTY_CARDS: ScratchCard[] = [];

const isDevUnconfigured =
  typeof __DEV__ !== 'undefined' && __DEV__ && !getCustomerApiUrl();

export const useRewardsStore = create<RewardsState>((set, get) => ({
  cardsByCustomer: isDevUnconfigured ? INITIAL_CARDS : {},
  qualifyingOrders: isDevUnconfigured ? INITIAL_QUALIFYING_ORDERS : {},
  rewardCodes: {},
  inFlightLocks: {},
  isLoadingRewards: false,
  isClaimingReward: false,
  rewardsError: null,

  loadCloudScratchState: async (customerId: string) => {
    if (!getCustomerApiUrl() || !customerId || customerId === 'guest') return;
    set({ isLoadingRewards: true, rewardsError: null });
    try {
      const res = await scratchService.fetchCurrent(customerId);
      if (!res.ok) {
        set({ isLoadingRewards: false, rewardsError: res.message });
        return;
      }
      set((state) => {
        const nextCodes = { ...state.rewardCodes };
        for (const rc of res.data.rewardCodes) {
          if (rc.code) nextCodes[rc.code] = rc;
        }
        return {
          cardsByCustomer: {
            ...state.cardsByCustomer,
            [customerId]: res.data.cards,
          },
          rewardCodes: nextCodes,
          isLoadingRewards: false,
          rewardsError: null,
        };
      });
    } catch (err) {
      set({
        isLoadingRewards: false,
        rewardsError:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load Scratch & Win rewards right now.',
      });
    }
  },

  claimCloudScratchCard: async (customerId: string, cardId: string) => {
    const lockKey = `claim:${customerId}:${cardId}`;
    if (get().inFlightLocks[lockKey] || get().isClaimingReward) {
      return { success: false, error: 'Reward claim already in progress.' };
    }

    set((s) => ({
      inFlightLocks: { ...s.inFlightLocks, [lockKey]: true },
      isClaimingReward: true,
    }));

    try {
      const res = await scratchService.claimCard({ customerId, cardId });

      if (!res.ok) {
        set((s) => {
          const locks = { ...s.inFlightLocks };
          delete locks[lockKey];
          return { inFlightLocks: locks, isClaimingReward: false };
        });
        return { success: false, error: res.message };
      }

      const rewardCode = res.data.rewardCode;
      set((s) => {
        const locks = { ...s.inFlightLocks };
        delete locks[lockKey];
        const existingCards = s.cardsByCustomer[customerId] || [];
        const updatedCards = existingCards.map((c) =>
          c.id === cardId ? { ...c, status: 'AVAILABLE' as const, rewardCode } : c
        );
        return {
          cardsByCustomer: { ...s.cardsByCustomer, [customerId]: updatedCards },
          rewardCodes: { ...s.rewardCodes, [rewardCode.code]: rewardCode },
          inFlightLocks: locks,
          isClaimingReward: false,
        };
      });

      return { success: true, rewardCode };
    } catch (err) {
      set((s) => {
        const locks = { ...s.inFlightLocks };
        delete locks[lockKey];
        return { inFlightLocks: locks, isClaimingReward: false };
      });
      return {
        success: false,
        error:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to claim scratch reward right now.',
      };
    }
  },

  ensureCustomer: (customerId: string) => {
    const cid = customerId && customerId !== 'guest' ? customerId : SEEDED_CUSTOMER;
    const existing = get().cardsByCustomer[cid];
    if (existing && existing.length > 0) return existing;

    const initialCard: ScratchCard = {
      id: `card-${cid}-1`,
      customerId: cid,
      cardNumber: 1,
      piecesUnlocked: 0,
      qualifyingOrderIds: [],
      status: 'LOCKED',
      rewardCode: null,
    };

    set((state) => ({
      cardsByCustomer: {
        ...state.cardsByCustomer,
        [cid]: [initialCard],
      },
    }));
    return [initialCard];
  },

  getCurrentCard: (customerId: string) => {
    const cid = customerId && customerId !== 'guest' ? customerId : SEEDED_CUSTOMER;
    const cards =
      get().cardsByCustomer[cid] ??
      (getCustomerApiUrl() ? EMPTY_CARDS : get().cardsByCustomer[SEEDED_CUSTOMER] || EMPTY_CARDS);
    return (
      cards.find((c) => c.status === 'LOCKED' || c.status === 'READY_TO_SCRATCH') ||
      cards[cards.length - 1]
    );
  },

  getCards: (customerId: string) => {
    const cid = customerId && customerId !== 'guest' ? customerId : SEEDED_CUSTOMER;
    return get().cardsByCustomer[cid] || EMPTY_CARDS;
  },

  getRewardCodes: (customerId: string) => {
    const cid = customerId && customerId !== 'guest' ? customerId : SEEDED_CUSTOMER;
    return Object.values(get().rewardCodes).filter((rc) => rc.customerId === cid);
  },

  qualifyOrder: ({ customerId, orderId, orderAmount, orderStatus }) => {
    const cid = customerId && customerId !== 'guest' ? customerId : '';
    if (!cid) {
      return { qualified: false, reason: 'UNAUTHORIZED' };
    }
    if (!orderId) {
      return { qualified: false, reason: 'INVALID_ORDER' };
    }

    const { qualifyingOrders } = get();
    if (qualifyingOrders[orderId]) {
      return { qualified: false, duplicate: true, reason: 'ORDER_ALREADY_COUNTED' };
    }

    const normalizedStatus = String(orderStatus || '').toUpperCase();
    if (!QUALIFYING_STATUSES.has(normalizedStatus)) {
      return { qualified: false, reason: 'ORDER_NOT_COMPLETED' };
    }

    if (!Number.isFinite(orderAmount) || orderAmount < QUALIFYING_MIN_AMOUNT) {
      return { qualified: false, reason: 'MINIMUM_ORDER_VALUE_NOT_MET' };
    }

    const cards = [...get().ensureCustomer(cid)];
    let targetIndex = cards.findIndex((c) => c.status === 'LOCKED' && c.piecesUnlocked < 4);
    if (targetIndex === -1) {
      const nextNum = cards.length + 1;
      cards.push({
        id: `card-${cid}-${nextNum}`,
        customerId: cid,
        cardNumber: nextNum,
        piecesUnlocked: 0,
        qualifyingOrderIds: [],
        status: 'LOCKED',
        rewardCode: null,
      });
      targetIndex = cards.length - 1;
    }

    const targetCard = { ...cards[targetIndex] };
    targetCard.piecesUnlocked = Math.min(4, targetCard.piecesUnlocked + 1);
    targetCard.qualifyingOrderIds = [...targetCard.qualifyingOrderIds, orderId];
    const now = new Date().toISOString();

    if (targetCard.piecesUnlocked === 4) {
      targetCard.status = 'READY_TO_SCRATCH';
      targetCard.completedAt = now;
    }

    cards[targetIndex] = targetCard;

    const record: QualifyingOrderRecord = {
      orderId,
      customerId: cid,
      orderAmount,
      orderStatus: normalizedStatus as 'DELIVERED' | 'COMPLETED',
      scratchCardId: targetCard.id,
      pieceNumber: targetCard.piecesUnlocked,
      qualifiedAt: now,
    };

    set((state) => ({
      cardsByCustomer: {
        ...state.cardsByCustomer,
        [cid]: cards,
      },
      qualifyingOrders: {
        ...state.qualifyingOrders,
        [orderId]: record,
      },
    }));

    return {
      qualified: true,
      pieceUnlocked: targetCard.piecesUnlocked,
      cardReadyToScratch: targetCard.status === 'READY_TO_SCRATCH',
    };
  },

  scratchCard: (customerId, cardId) => {
    const cid = customerId && customerId !== 'guest' ? customerId : '';
    if (!cid) return { success: false, error: 'Please log in to scratch rewards.' };

    const lockKey = `scratch:${cid}:${cardId}`;
    if (get().inFlightLocks[lockKey]) {
      return { success: false, error: 'Scratch already in progress.' };
    }

    set((state) => ({ inFlightLocks: { ...state.inFlightLocks, [lockKey]: true } }));
    try {
      const cards = [...get().ensureCustomer(cid)];
      const idx = cards.findIndex((c) => c.id === cardId);
      if (idx === -1) return { success: false, error: 'Scratch card not found.' };

      const card = { ...cards[idx] };
      if (card.status === 'LOCKED') {
        return {
          success: false,
          error: `Complete ${4 - card.piecesUnlocked} more ₹200+ order(s) to unlock.`,
        };
      }
      if (card.status === 'AVAILABLE' || card.status === 'REDEEMED' || card.rewardCode) {
        return { success: false, error: 'This scratch card has already been scratched.' };
      }

      const code = generateUniqueCode(get().rewardCodes);
      const now = new Date().toISOString();
      const discountOptions = [75, 100, 125, 150];
      const discountAmount = discountOptions[(card.cardNumber - 1) % discountOptions.length];

      const rewardRecord: RewardCodeRecord = {
        id: `rc-${Date.now()}-${card.cardNumber}`,
        code,
        scratchCardId: card.id,
        customerId: cid,
        discountAmount,
        minOrderValue: 0,
        title: `Flat ₹${discountAmount} OFF Reward`,
        status: 'ACTIVE',
        createdAt: now,
      };

      card.status = 'AVAILABLE';
      card.scratchedAt = now;
      card.rewardCode = rewardRecord;
      cards[idx] = card;

      // Ensure next locked card exists
      const hasLocked = cards.some((c) => c.status === 'LOCKED');
      if (!hasLocked) {
        const nextNum = cards.length + 1;
        cards.push({
          id: `card-${cid}-${nextNum}`,
          customerId: cid,
          cardNumber: nextNum,
          piecesUnlocked: 0,
          qualifyingOrderIds: [],
          status: 'LOCKED',
          rewardCode: null,
        });
      }

      set((state) => ({
        cardsByCustomer: {
          ...state.cardsByCustomer,
          [cid]: cards,
        },
        rewardCodes: {
          ...state.rewardCodes,
          [code]: rewardRecord,
        },
      }));

      return { success: true, rewardCode: rewardRecord };
    } finally {
      set((state) => {
        const nextLocks = { ...state.inFlightLocks };
        delete nextLocks[lockKey];
        return { inFlightLocks: nextLocks };
      });
    }
  },

  redeemCode: ({ customerId, code, orderReference, orderAmount = 200 }) => {
    const cid = customerId && customerId !== 'guest' ? customerId : '';
    if (!cid) return { success: false, error: 'Authentication required.' };

    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) return { success: false, error: 'Enter a valid reward code.' };

    const lockKey = `redeem:${normalized}`;
    if (get().inFlightLocks[lockKey]) {
      return { success: false, error: 'Redemption already in progress.' };
    }

    set((state) => ({ inFlightLocks: { ...state.inFlightLocks, [lockKey]: true } }));
    try {
      const rewardRecord = get().rewardCodes[normalized];
      if (!rewardRecord) {
        return { success: false, error: 'Reward code not found.' };
      }
      if (rewardRecord.customerId !== cid) {
        return { success: false, error: 'This reward code belongs to another account.' };
      }
      if (rewardRecord.status === 'USED') {
        return { success: false, error: 'This code has already been redeemed (USED).' };
      }
      if (orderAmount < rewardRecord.minOrderValue) {
        return {
          success: false,
          error: `Minimum order value of ₹${rewardRecord.minOrderValue} required.`,
        };
      }

      const cards = [...get().ensureCustomer(cid)];
      const cardIdx = cards.findIndex((c) => c.id === rewardRecord.scratchCardId);
      if (cardIdx === -1 || cards[cardIdx].status === 'REDEEMED') {
        return { success: false, error: 'This scratch card reward is already redeemed.' };
      }

      const now = new Date().toISOString();
      const orderRef = orderReference || `Z${Math.floor(100000 + Math.random() * 900000)}`;

      const updatedReward: RewardCodeRecord = {
        ...rewardRecord,
        status: 'USED',
        redeemedAt: now,
        orderReference: orderRef,
      };

      const updatedCard: ScratchCard = {
        ...cards[cardIdx],
        status: 'REDEEMED',
        rewardCode: updatedReward,
      };
      cards[cardIdx] = updatedCard;

      set((state) => ({
        cardsByCustomer: {
          ...state.cardsByCustomer,
          [cid]: cards,
        },
        rewardCodes: {
          ...state.rewardCodes,
          [normalized]: updatedReward,
        },
      }));

      return {
        success: true,
        discountAmount: updatedReward.discountAmount,
        rewardCode: updatedReward,
      };
    } finally {
      set((state) => {
        const nextLocks = { ...state.inFlightLocks };
        delete nextLocks[lockKey];
        return { inFlightLocks: nextLocks };
      });
    }
  },
}));
