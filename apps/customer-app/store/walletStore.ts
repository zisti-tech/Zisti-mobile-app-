import { create } from 'zustand';
import { WalletAccount, WalletTransaction } from '@zisti/shared';

interface DepositResult {
  credited: boolean;
  duplicate?: boolean;
  status: 'SUCCESS' | 'FAILED' | 'CANCELLED';
  depositedAmount: number;
  bonusCredited: number;
  error?: string;
}

interface DebitResult {
  debited: boolean;
  duplicate?: boolean;
  error?: string;
}

interface WalletState {
  walletsByCustomer: Record<string, WalletAccount>;
  processedKeys: Record<string, boolean>;
  inFlightLocks: Record<string, boolean>;

  getWallet: (customerId: string) => WalletAccount;
  processMealPassDeposit: (params: {
    customerId: string;
    amount: number;
    paymentStatus: 'SUCCESS' | 'FAILED' | 'CANCELLED';
    paymentReference?: string;
    idempotencyKey?: string;
  }) => DepositResult;
  debitWallet: (params: {
    customerId: string;
    amount: number;
    orderReference: string;
    idempotencyKey?: string;
    description?: string;
  }) => DebitResult;
}

const DEFAULT_CUSTOMER = 'cust-101';

const EMPTY_WALLET = (customerId: string): WalletAccount => ({
  customerId,
  depositedBalance: 0,
  bonusBalance: 0,
  totalBalance: 0,
  transactions: [],
});

const STATIC_EMPTY_WALLET: WalletAccount = EMPTY_WALLET(DEFAULT_CUSTOMER);

export const useWalletStore = create<WalletState>((set, get) => ({
  walletsByCustomer: {
    [DEFAULT_CUSTOMER]: EMPTY_WALLET(DEFAULT_CUSTOMER),
  },
  processedKeys: {},
  inFlightLocks: {},

  getWallet: (customerId: string) => {
    const cid = customerId && customerId !== 'guest' ? customerId : DEFAULT_CUSTOMER;
    return get().walletsByCustomer[cid] || STATIC_EMPTY_WALLET;
  },

  processMealPassDeposit: ({
    customerId,
    amount,
    paymentStatus,
    paymentReference,
    idempotencyKey,
  }) => {
    const cid = customerId && customerId !== 'guest' ? customerId : '';
    if (!cid) {
      return {
        credited: false,
        status: 'FAILED',
        depositedAmount: 0,
        bonusCredited: 0,
        error: 'Please log in to add Meal Pass balance.',
      };
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return {
        credited: false,
        status: 'FAILED',
        depositedAmount: 0,
        bonusCredited: 0,
        error: 'Enter a valid deposit amount greater than ₹0.',
      };
    }

    const payRef = paymentReference || `MP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const idemKey = idempotencyKey || payRef;

    if (get().processedKeys[idemKey] || get().processedKeys[payRef] || get().inFlightLocks[idemKey]) {
      return {
        credited: false,
        duplicate: true,
        status: paymentStatus,
        depositedAmount: 0,
        bonusCredited: 0,
        error: 'Duplicate transaction prevented.',
      };
    }

    set((state) => ({ inFlightLocks: { ...state.inFlightLocks, [idemKey]: true } }));
    try {
      const current = get().walletsByCustomer[cid] || EMPTY_WALLET(cid);
      const now = new Date().toISOString();

      if (paymentStatus !== 'SUCCESS') {
        const failedTxn: WalletTransaction = {
          id: `wtx-${Date.now()}`,
          customerId: cid,
          idempotencyKey: idemKey,
          paymentReference: payRef,
          type: 'DEPOSIT',
          amount,
          bonusAmount: 0,
          status: paymentStatus,
          description: `Meal Pass Deposit (${paymentStatus}) — No bonus credited`,
          createdAt: now,
        };

        set((state) => ({
          walletsByCustomer: {
            ...state.walletsByCustomer,
            [cid]: {
              ...current,
              transactions: [failedTxn, ...current.transactions],
            },
          },
          processedKeys: {
            ...state.processedKeys,
            [idemKey]: true,
            [payRef]: true,
          },
        }));

        return {
          credited: false,
          status: paymentStatus,
          depositedAmount: 0,
          bonusCredited: 0,
        };
      }

      const bonusAmount = Math.round(amount * 0.1 * 100) / 100;

      const depositTxn: WalletTransaction = {
        id: `wtx-dep-${Date.now()}`,
        customerId: cid,
        idempotencyKey: idemKey,
        paymentReference: payRef,
        type: 'DEPOSIT',
        amount,
        bonusAmount: 0,
        status: 'SUCCESS',
        description: `Meal Pass Deposit`,
        createdAt: now,
      };

      const bonusTxn: WalletTransaction = {
        id: `wtx-bon-${Date.now() + 1}`,
        customerId: cid,
        idempotencyKey: `${idemKey}:bonus`,
        paymentReference: `${payRef}:bonus`,
        type: 'BONUS_10_PERCENT',
        amount: bonusAmount,
        bonusAmount,
        status: 'SUCCESS',
        description: `10% Meal Pass Bonus Extra`,
        createdAt: now,
      };

      const nextDeposited = Math.round((current.depositedBalance + amount) * 100) / 100;
      const nextBonus = Math.round((current.bonusBalance + bonusAmount) * 100) / 100;
      const nextTotal = Math.round((nextDeposited + nextBonus) * 100) / 100;

      set((state) => ({
        walletsByCustomer: {
          ...state.walletsByCustomer,
          [cid]: {
            customerId: cid,
            depositedBalance: nextDeposited,
            bonusBalance: nextBonus,
            totalBalance: nextTotal,
            transactions: [bonusTxn, depositTxn, ...current.transactions],
          },
        },
        processedKeys: {
          ...state.processedKeys,
          [idemKey]: true,
          [payRef]: true,
        },
      }));

      return {
        credited: true,
        status: 'SUCCESS',
        depositedAmount: amount,
        bonusCredited: bonusAmount,
      };
    } finally {
      set((state) => {
        const nextLocks = { ...state.inFlightLocks };
        delete nextLocks[idemKey];
        return { inFlightLocks: nextLocks };
      });
    }
  },

  debitWallet: ({ customerId, amount, orderReference, idempotencyKey, description }) => {
    const cid = customerId && customerId !== 'guest' ? customerId : '';
    if (!cid) return { debited: false, error: 'Authentication required.' };
    if (!Number.isFinite(amount) || amount <= 0) {
      return { debited: false, error: 'Invalid debit amount.' };
    }

    const idemKey = idempotencyKey || `debit:${cid}:${orderReference}`;
    if (get().processedKeys[idemKey]) {
      return { debited: false, duplicate: true, error: 'Payment already processed.' };
    }

    const current = get().walletsByCustomer[cid] || EMPTY_WALLET(cid);
    if (current.totalBalance < amount) {
      return {
        debited: false,
        error: `Insufficient Meal Pass balance (Available: ₹${current.totalBalance}).`,
      };
    }

    const fromDeposit = Math.min(current.depositedBalance, amount);
    const remaining = Math.round((amount - fromDeposit) * 100) / 100;
    const fromBonus = Math.min(current.bonusBalance, remaining);

    const nextDeposited = Math.round((current.depositedBalance - fromDeposit) * 100) / 100;
    const nextBonus = Math.round((current.bonusBalance - fromBonus) * 100) / 100;
    const nextTotal = Math.round((nextDeposited + nextBonus) * 100) / 100;

    const debitTxn: WalletTransaction = {
      id: `wtx-deb-${Date.now()}`,
      customerId: cid,
      idempotencyKey: idemKey,
      paymentReference: `ORDPAY-${orderReference}`,
      type: 'ORDER_DEBIT',
      amount,
      bonusAmount: fromBonus,
      status: 'SUCCESS',
      description: description || `Paid for Order #${orderReference}`,
      orderReference,
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      walletsByCustomer: {
        ...state.walletsByCustomer,
        [cid]: {
          customerId: cid,
          depositedBalance: nextDeposited,
          bonusBalance: nextBonus,
          totalBalance: nextTotal,
          transactions: [debitTxn, ...current.transactions],
        },
      },
      processedKeys: {
        ...state.processedKeys,
        [idemKey]: true,
      },
    }));

    return { debited: true };
  },
}));
