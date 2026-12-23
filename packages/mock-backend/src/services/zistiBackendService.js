const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const {
  MONTHLY_LUNCH_PLANS,
  MINI_PARTY_PACKAGES,
  SCHOOL_OFFICE_PLANS,
  SUNDAY_FAMILY_PACKAGE,
} = require('../catalog');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const QUALIFYING_MIN_AMOUNT = 200;
const QUALIFYING_STATUSES = new Set(['DELIVERED', 'COMPLETED']);

class ApiError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

class ZistiBackendService {
  constructor({ storagePath = null } = {}) {
    this.storagePath = storagePath;
    this.inFlightLocks = new Set();
    this.state = this._loadInitialState();
  }

  _loadInitialState() {
    if (this.storagePath && fs.existsSync(this.storagePath)) {
      try {
        return JSON.parse(fs.readFileSync(this.storagePath, 'utf8'));
      } catch (_err) {
        // Fallback to clean state if file is unreadable
      }
    }
    return {
      scratchProgress: {},       // customerId -> { completedOrdersCount, updatedAt }
      scratchCards: {},          // customerId -> ScratchCard[]
      qualifyingOrders: {},      // orderId -> QualifyingOrderRecord
      rewardCodes: {},           // code -> RewardCodeRecord
      rewardRedemptions: [],     // audit trail
      wallets: {},               // customerId -> WalletAccount
      processedIdempotency: {},  // idempotencyKey -> result
      processedPaymentRefs: {},  // paymentReference -> result
      monthlySubscriptions: [],
      miniPartyOrders: [],
      schoolOfficeOrders: [],
      sundayFamilyOrders: [],
    };
  }

  _persist() {
    if (!this.storagePath) return;
    fs.mkdirSync(path.dirname(this.storagePath), { recursive: true });
    fs.writeFileSync(this.storagePath, JSON.stringify(this.state, null, 2));
  }

  _requireCustomer(customerId) {
    if (!customerId || typeof customerId !== 'string' || !customerId.trim() || customerId === 'guest') {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authenticated customer account is required.');
    }
    return customerId.trim();
  }

  async _withLock(lockKey, fn) {
    if (this.inFlightLocks.has(lockKey)) {
      throw new ApiError(409, 'CONCURRENT_REQUEST', 'Another request for this resource is already in progress.');
    }
    this.inFlightLocks.add(lockKey);
    try {
      return await fn();
    } finally {
      this.inFlightLocks.delete(lockKey);
    }
  }

  _ensureCustomerScratchInit(customerId) {
    if (!this.state.scratchProgress[customerId]) {
      this.state.scratchProgress[customerId] = {
        completedOrdersCount: 0,
        updatedAt: new Date().toISOString(),
      };
    }
    if (!this.state.scratchCards[customerId] || this.state.scratchCards[customerId].length === 0) {
      this.state.scratchCards[customerId] = [
        {
          id: `card-${customerId}-1`,
          customerId,
          cardNumber: 1,
          piecesUnlocked: 0,
          qualifyingOrderIds: [],
          status: 'LOCKED',
          rewardCode: null,
        },
      ];
    }
  }

  _ensureWallet(customerId) {
    if (!this.state.wallets[customerId]) {
      this.state.wallets[customerId] = {
        customerId,
        depositedBalance: 0,
        bonusBalance: 0,
        totalBalance: 0,
        transactions: [],
      };
    }
    return this.state.wallets[customerId];
  }

  _generateUniqueRewardCode() {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let suffix = '';
      const bytes = crypto.randomBytes(5);
      for (let i = 0; i < 5; i += 1) {
        suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      const candidate = `ZISTI-${suffix}`;
      if (!this.state.rewardCodes[candidate]) {
        return candidate;
      }
    }
    throw new ApiError(500, 'CODE_GEN_FAILED', 'Unable to generate unique reward code.');
  }

  // ==================== SCRATCH & WIN ====================

  getRewardsStatus(customerId) {
    const cid = this._requireCustomer(customerId);
    this._ensureCustomerScratchInit(cid);
    const cards = this.state.scratchCards[cid];
    const currentLockedCard =
      cards.find((c) => c.status === 'LOCKED' || c.status === 'READY_TO_SCRATCH') ||
      cards[cards.length - 1];

    const codes = Object.values(this.state.rewardCodes).filter((rc) => rc.customerId === cid);
    const progress = this.state.scratchProgress[cid];

    return {
      customerId: cid,
      minimumOrderValue: QUALIFYING_MIN_AMOUNT,
      completedQualifyingOrders: progress.completedOrdersCount,
      currentCard: currentLockedCard,
      cards,
      rewardCodes: codes,
      redemptions: this.state.rewardRedemptions.filter((r) => r.customerId === cid),
    };
  }

  async qualifyOrder({ customerId, orderId, orderAmount, orderStatus }) {
    const cid = this._requireCustomer(customerId);
    if (!orderId || typeof orderId !== 'string') {
      throw new ApiError(400, 'INVALID_ORDER', 'Valid orderId is required.');
    }

    return this._withLock(`qualify:${orderId}`, async () => {
      if (this.state.qualifyingOrders[orderId]) {
        return {
          qualified: false,
          duplicate: true,
          reason: 'ORDER_ALREADY_COUNTED',
          status: this.getRewardsStatus(cid),
        };
      }

      const normalizedStatus = String(orderStatus || '').toUpperCase();
      if (!QUALIFYING_STATUSES.has(normalizedStatus)) {
        return {
          qualified: false,
          reason: 'ORDER_NOT_COMPLETED',
          status: this.getRewardsStatus(cid),
        };
      }

      const amount = Number(orderAmount);
      if (!Number.isFinite(amount) || amount < QUALIFYING_MIN_AMOUNT) {
        return {
          qualified: false,
          reason: 'MINIMUM_ORDER_VALUE_NOT_MET',
          status: this.getRewardsStatus(cid),
        };
      }

      this._ensureCustomerScratchInit(cid);
      const cards = this.state.scratchCards[cid];

      // Find current locked card (< 4 pieces)
      let targetCard = cards.find((c) => c.status === 'LOCKED' && c.piecesUnlocked < 4);
      if (!targetCard) {
        const nextNum = cards.length + 1;
        targetCard = {
          id: `card-${cid}-${nextNum}`,
          customerId: cid,
          cardNumber: nextNum,
          piecesUnlocked: 0,
          qualifyingOrderIds: [],
          status: 'LOCKED',
          rewardCode: null,
        };
        cards.push(targetCard);
      }

      targetCard.piecesUnlocked += 1;
      targetCard.qualifyingOrderIds.push(orderId);
      const now = new Date().toISOString();

      if (targetCard.piecesUnlocked >= 4) {
        targetCard.piecesUnlocked = 4;
        targetCard.status = 'READY_TO_SCRATCH';
        targetCard.completedAt = now;
      }

      this.state.qualifyingOrders[orderId] = {
        orderId,
        customerId: cid,
        orderAmount: amount,
        orderStatus: normalizedStatus,
        scratchCardId: targetCard.id,
        pieceNumber: targetCard.piecesUnlocked,
        qualifiedAt: now,
      };

      this.state.scratchProgress[cid].completedOrdersCount += 1;
      this.state.scratchProgress[cid].updatedAt = now;
      this._persist();

      return {
        qualified: true,
        pieceUnlocked: targetCard.piecesUnlocked,
        cardReadyToScratch: targetCard.status === 'READY_TO_SCRATCH',
        card: targetCard,
        status: this.getRewardsStatus(cid),
      };
    });
  }

  async scratchCard({ customerId, cardId }) {
    const cid = this._requireCustomer(customerId);
    if (!cardId) {
      throw new ApiError(400, 'INVALID_CARD_ID', 'cardId is required.');
    }

    return this._withLock(`scratch:${cid}:${cardId}`, async () => {
      this._ensureCustomerScratchInit(cid);
      const cards = this.state.scratchCards[cid];
      const card = cards.find((c) => c.id === cardId);

      if (!card) {
        throw new ApiError(404, 'CARD_NOT_FOUND', 'Scratch card not found for this customer.');
      }
      if (card.customerId !== cid) {
        throw new ApiError(403, 'FORBIDDEN', 'You cannot scratch another customer card.');
      }
      if (card.status === 'LOCKED') {
        throw new ApiError(
          400,
          'CARD_LOCKED',
          `Complete ${4 - card.piecesUnlocked} more qualifying order(s) of ₹200+ to unlock this card.`
        );
      }
      if (card.status === 'AVAILABLE' || card.status === 'REDEEMED' || card.rewardCode) {
        throw new ApiError(409, 'CARD_ALREADY_SCRATCHED', 'This scratch card has already been scratched.');
      }

      const code = this._generateUniqueRewardCode();
      const now = new Date().toISOString();
      const discountOptions = [75, 100, 125, 150];
      const discountAmount = discountOptions[(card.cardNumber - 1) % discountOptions.length];

      const rewardRecord = {
        id: `rc-${crypto.randomUUID()}`,
        code,
        scratchCardId: card.id,
        customerId: cid,
        discountAmount,
        minOrderValue: 0,
        title: `Flat ₹${discountAmount} OFF Reward`,
        status: 'ACTIVE',
        createdAt: now,
      };

      this.state.rewardCodes[code] = rewardRecord;
      card.status = 'AVAILABLE';
      card.scratchedAt = now;
      card.rewardCode = rewardRecord;

      // Ensure there is always a next locked card ready for subsequent orders
      const hasLockedOrReady = cards.some((c) => c.status === 'LOCKED');
      if (!hasLockedOrReady) {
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

      this._persist();
      return {
        success: true,
        card,
        rewardCode: rewardRecord,
        status: this.getRewardsStatus(cid),
      };
    });
  }

  async redeemRewardCode({ customerId, code, orderReference, orderAmount = 200 }) {
    const cid = this._requireCustomer(customerId);
    const normalizedCode = String(code || '').trim().toUpperCase();
    if (!normalizedCode) {
      throw new ApiError(400, 'INVALID_CODE', 'Reward code is required.');
    }

    return this._withLock(`redeem:${normalizedCode}`, async () => {
      const rewardRecord = this.state.rewardCodes[normalizedCode];
      if (!rewardRecord) {
        throw new ApiError(404, 'CODE_NOT_FOUND', 'Invalid reward redemption code.');
      }
      if (rewardRecord.customerId !== cid) {
        throw new ApiError(403, 'CODE_OWNER_MISMATCH', 'This reward code belongs to a different account.');
      }
      if (rewardRecord.status === 'USED') {
        throw new ApiError(409, 'CODE_ALREADY_USED', 'This redemption code has already been USED.');
      }
      if (Number(orderAmount) < rewardRecord.minOrderValue) {
        throw new ApiError(
          400,
          'MIN_ORDER_NOT_MET',
          `Minimum order of ₹${rewardRecord.minOrderValue} required.`
        );
      }

      const cards = this.state.scratchCards[cid] || [];
      const card = cards.find((c) => c.id === rewardRecord.scratchCardId);
      if (!card || card.status === 'REDEEMED') {
        throw new ApiError(409, 'CARD_ALREADY_REDEEMED', 'Reward for this scratch card is already redeemed.');
      }

      const now = new Date().toISOString();
      const orderRef = orderReference || `ORD-${Date.now()}`;

      // Atomically mark ONLY this card and this code as USED/REDEEMED
      rewardRecord.status = 'USED';
      rewardRecord.redeemedAt = now;
      rewardRecord.orderReference = orderRef;

      card.status = 'REDEEMED';
      card.rewardCode = { ...rewardRecord };

      const redemptionRecord = {
        id: `red-${crypto.randomUUID()}`,
        rewardCodeId: rewardRecord.id,
        code: normalizedCode,
        scratchCardId: card.id,
        customerId: cid,
        orderReference: orderRef,
        status: 'USED',
        redeemedAt: now,
      };
      this.state.rewardRedemptions.push(redemptionRecord);
      this._persist();

      return {
        success: true,
        discountAmount: rewardRecord.discountAmount,
        redemption: redemptionRecord,
        rewardCode: rewardRecord,
        status: this.getRewardsStatus(cid),
      };
    });
  }

  // ==================== MEAL PASS WALLET ====================

  getWallet(customerId) {
    const cid = this._requireCustomer(customerId);
    const wallet = this._ensureWallet(cid);
    return {
      ...wallet,
      transactions: [...wallet.transactions],
    };
  }

  async processMealPassDeposit({
    customerId,
    amount,
    paymentStatus = 'SUCCESS',
    paymentReference,
    idempotencyKey,
  }) {
    const cid = this._requireCustomer(customerId);
    const depositAmount = Number(amount);
    if (!Number.isFinite(depositAmount) || depositAmount <= 0) {
      throw new ApiError(400, 'INVALID_AMOUNT', 'Deposit amount must be greater than ₹0.');
    }

    const normalizedPayStatus = String(paymentStatus).toUpperCase();
    const payRef = paymentReference || `PAY-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const idemKey = idempotencyKey || payRef;

    return this._withLock(`wallet-dep:${idemKey}`, async () => {
      if (this.state.processedIdempotency[idemKey]) {
        return {
          ...this.state.processedIdempotency[idemKey],
          duplicate: true,
        };
      }
      if (this.state.processedPaymentRefs[payRef]) {
        return {
          ...this.state.processedPaymentRefs[payRef],
          duplicate: true,
        };
      }

      const wallet = this._ensureWallet(cid);
      const now = new Date().toISOString();

      // Strictly block bonus & deposit credits for FAILED / CANCELLED payments
      if (normalizedPayStatus !== 'SUCCESS') {
        const failedStatus = normalizedPayStatus === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
        const failedTxn = {
          id: `wtx-${crypto.randomUUID()}`,
          customerId: cid,
          idempotencyKey: idemKey,
          paymentReference: payRef,
          type: 'DEPOSIT',
          amount: depositAmount,
          bonusAmount: 0,
          status: failedStatus,
          description: `Meal Pass Deposit (${failedStatus}) — No bonus credited`,
          createdAt: now,
        };
        wallet.transactions.unshift(failedTxn);

        const result = {
          credited: false,
          status: failedStatus,
          depositedAmount: 0,
          bonusCredited: 0,
          wallet: this.getWallet(cid),
          transaction: failedTxn,
        };
        this.state.processedIdempotency[idemKey] = result;
        this.state.processedPaymentRefs[payRef] = result;
        this._persist();
        return result;
      }

      // Confirmed payment: credit deposit + 10% promotional bonus as separate ledger records
      const bonusAmount = Math.round(depositAmount * 0.1 * 100) / 100;

      const depositTxn = {
        id: `wtx-${crypto.randomUUID()}`,
        customerId: cid,
        idempotencyKey: idemKey,
        paymentReference: payRef,
        type: 'DEPOSIT',
        amount: depositAmount,
        bonusAmount: 0,
        status: 'SUCCESS',
        description: `Meal Pass Deposit ₹${depositAmount}`,
        createdAt: now,
      };

      const bonusTxn = {
        id: `wtx-${crypto.randomUUID()}`,
        customerId: cid,
        idempotencyKey: `${idemKey}:bonus`,
        paymentReference: `${payRef}:bonus`,
        type: 'BONUS_10_PERCENT',
        amount: bonusAmount,
        bonusAmount,
        status: 'SUCCESS',
        description: `Meal Pass 10% Extra Bonus (+₹${bonusAmount})`,
        createdAt: now,
      };

      wallet.depositedBalance = Math.round((wallet.depositedBalance + depositAmount) * 100) / 100;
      wallet.bonusBalance = Math.round((wallet.bonusBalance + bonusAmount) * 100) / 100;
      wallet.totalBalance = Math.round((wallet.depositedBalance + wallet.bonusBalance) * 100) / 100;

      wallet.transactions.unshift(bonusTxn);
      wallet.transactions.unshift(depositTxn);

      const result = {
        credited: true,
        status: 'SUCCESS',
        depositedAmount: depositAmount,
        bonusCredited: bonusAmount,
        totalAdded: depositAmount + bonusAmount,
        wallet: this.getWallet(cid),
        transaction: depositTxn,
        bonusTransaction: bonusTxn,
      };

      this.state.processedIdempotency[idemKey] = result;
      this.state.processedPaymentRefs[payRef] = result;
      this._persist();
      return result;
    });
  }

  async debitWallet({ customerId, amount, orderReference, idempotencyKey, description }) {
    const cid = this._requireCustomer(customerId);
    const debitAmount = Number(amount);
    if (!Number.isFinite(debitAmount) || debitAmount <= 0) {
      throw new ApiError(400, 'INVALID_DEBIT', 'Debit amount must be greater than ₹0.');
    }

    const orderRef = orderReference || `ORD-${Date.now()}`;
    const idemKey = idempotencyKey || `debit:${cid}:${orderRef}`;

    return this._withLock(`wallet-deb:${idemKey}`, async () => {
      if (this.state.processedIdempotency[idemKey]) {
        return {
          ...this.state.processedIdempotency[idemKey],
          duplicate: true,
        };
      }

      const wallet = this._ensureWallet(cid);
      if (wallet.totalBalance < debitAmount) {
        throw new ApiError(
          400,
          'INSUFFICIENT_WALLET_BALANCE',
          `Insufficient wallet balance. Available: ₹${wallet.totalBalance}, Required: ₹${debitAmount}.`
        );
      }

      // Deduct from depositedBalance first, then bonusBalance (never negative)
      const fromDeposit = Math.min(wallet.depositedBalance, debitAmount);
      const remaining = Math.round((debitAmount - fromDeposit) * 100) / 100;
      const fromBonus = Math.min(wallet.bonusBalance, remaining);

      wallet.depositedBalance = Math.round((wallet.depositedBalance - fromDeposit) * 100) / 100;
      wallet.bonusBalance = Math.round((wallet.bonusBalance - fromBonus) * 100) / 100;
      wallet.totalBalance = Math.round((wallet.depositedBalance + wallet.bonusBalance) * 100) / 100;

      const txn = {
        id: `wtx-${crypto.randomUUID()}`,
        customerId: cid,
        idempotencyKey: idemKey,
        paymentReference: `DEB-${Date.now()}`,
        type: 'ORDER_DEBIT',
        amount: debitAmount,
        bonusAmount: fromBonus,
        status: 'SUCCESS',
        description: description || `Payment for Order #${orderRef}`,
        orderReference: orderRef,
        createdAt: new Date().toISOString(),
      };
      wallet.transactions.unshift(txn);

      const result = {
        debited: true,
        amountDebited: debitAmount,
        wallet: this.getWallet(cid),
        transaction: txn,
      };
      this.state.processedIdempotency[idemKey] = result;
      this._persist();
      return result;
    });
  }

  // ==================== FOOD PACKAGES ====================

  getPackageCatalog() {
    return {
      monthlyLunchPlans: MONTHLY_LUNCH_PLANS,
      miniPartyPackages: MINI_PARTY_PACKAGES,
      schoolOfficePlans: SCHOOL_OFFICE_PLANS,
      sundayFamilyPackage: SUNDAY_FAMILY_PACKAGE,
    };
  }

  getCustomerPackageOrders(customerId) {
    const cid = this._requireCustomer(customerId);
    return {
      monthlySubscriptions: this.state.monthlySubscriptions.filter((s) => s.customerId === cid),
      miniPartyOrders: this.state.miniPartyOrders.filter((o) => o.customerId === cid),
      schoolOfficeOrders: this.state.schoolOfficeOrders.filter((o) => o.customerId === cid),
      sundayFamilyOrders: this.state.sundayFamilyOrders.filter((o) => o.customerId === cid),
    };
  }

  subscribeMonthlyLunch({ customerId, planId, startDate, deliveryAddress, mealPreference = 'VEG' }) {
    const cid = this._requireCustomer(customerId);
    const plan = MONTHLY_LUNCH_PLANS.find((p) => p.id === planId);
    if (!plan) {
      throw new ApiError(404, 'PLAN_NOT_FOUND', 'Selected Monthly Lunch Box plan does not exist.');
    }
    if (!deliveryAddress || !deliveryAddress.trim()) {
      throw new ApiError(400, 'ADDRESS_REQUIRED', 'Delivery address is required.');
    }

    const start = startDate ? new Date(startDate) : new Date();
    if (Number.isNaN(start.getTime())) {
      throw new ApiError(400, 'INVALID_DATE', 'Invalid subscription start date.');
    }
    const end = new Date(start.getTime());
    end.setDate(end.getDate() + plan.durationDays);

    const subscription = {
      id: `MLB-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: cid,
      planId: plan.id,
      planName: plan.name,
      price: plan.price,
      durationDays: plan.durationDays,
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
      status: 'ACTIVE',
      deliveryAddress: deliveryAddress.trim(),
      mealPreference: mealPreference === 'NON_VEG' ? 'NON_VEG' : 'VEG',
      createdAt: new Date().toISOString(),
    };

    this.state.monthlySubscriptions.unshift(subscription);
    this._persist();
    return subscription;
  }

  createMiniPartyOrder({
    customerId,
    packageId,
    guestCount,
    eventDate,
    deliveryTime,
    deliveryAddress,
    specialInstructions = '',
  }) {
    const cid = this._requireCustomer(customerId);
    const pkg = MINI_PARTY_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) {
      throw new ApiError(404, 'PACKAGE_NOT_FOUND', 'Selected Mini Party Box package does not exist.');
    }
    const guests = Number(guestCount);
    if (!Number.isFinite(guests) || guests < 10 || guests > 20) {
      throw new ApiError(400, 'INVALID_GUEST_COUNT', 'Mini Party Box is designed for 10–20 members.');
    }
    if (!eventDate || !deliveryTime || !deliveryAddress || !deliveryAddress.trim()) {
      throw new ApiError(400, 'MISSING_FIELDS', 'Event date, delivery time, and delivery address are required.');
    }

    const itemSubtotal = pkg.price;
    const taxes = Math.round(itemSubtotal * 0.05);
    const deliveryFee = 0;
    const totalPrice = itemSubtotal + taxes + deliveryFee;

    const order = {
      id: `MPB-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: cid,
      packageId: pkg.id,
      packageName: pkg.name,
      guestCount: guests,
      eventDate,
      deliveryTime,
      deliveryAddress: deliveryAddress.trim(),
      specialInstructions: specialInstructions.trim(),
      itemSubtotal,
      taxes,
      deliveryFee,
      totalPrice,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    this.state.miniPartyOrders.unshift(order);
    this._persist();
    return order;
  }

  createSchoolOfficeOrder({
    customerId,
    planId,
    frequency = 'DAILY',
    recurringDays = 22,
    organizationName,
    deliveryLocation,
    boxCount,
    deliveryDate,
    deliveryTime,
  }) {
    const cid = this._requireCustomer(customerId);
    const plan = SCHOOL_OFFICE_PLANS.find((p) => p.id === planId);
    if (!plan) {
      throw new ApiError(404, 'PLAN_NOT_FOUND', 'Selected School / Office plan does not exist.');
    }
    if (!organizationName || !organizationName.trim() || !deliveryLocation || !deliveryLocation.trim()) {
      throw new ApiError(400, 'MISSING_ORG_DETAILS', 'School/Office name and delivery location are required.');
    }
    const boxes = Number(boxCount);
    if (!Number.isFinite(boxes) || boxes < 1) {
      throw new ApiError(400, 'INVALID_BOX_COUNT', 'At least 1 lunch box is required.');
    }
    if (!deliveryDate || !deliveryTime) {
      throw new ApiError(400, 'MISSING_SCHEDULE', 'Delivery date and time are required.');
    }

    const normalizedFreq = frequency === 'RECURRING' ? 'RECURRING' : 'DAILY';
    const daysMultiplier = normalizedFreq === 'RECURRING' ? Math.max(2, Number(recurringDays) || 22) : 1;
    const totalPrice = plan.pricePerBox * boxes * daysMultiplier;

    const order = {
      id: `SOL-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: cid,
      planId: plan.id,
      planName: plan.name,
      category: plan.category,
      frequency: normalizedFreq,
      recurringDays: normalizedFreq === 'RECURRING' ? daysMultiplier : undefined,
      organizationName: organizationName.trim(),
      deliveryLocation: deliveryLocation.trim(),
      boxCount: boxes,
      deliveryDate,
      deliveryTime,
      totalPrice,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    this.state.schoolOfficeOrders.unshift(order);
    this._persist();
    return order;
  }

  createSundayFamilyOrder({
    customerId,
    sundayDate,
    foodPreference = 'STANDARD_WITH_NON_VEG',
    specialInstructions = '',
    deliveryAddress,
  }) {
    const cid = this._requireCustomer(customerId);
    if (!sundayDate || !deliveryAddress || !deliveryAddress.trim()) {
      throw new ApiError(400, 'MISSING_FIELDS', 'Sunday delivery date and delivery address are required.');
    }
    const parsedDate = new Date(sundayDate);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new ApiError(400, 'INVALID_DATE', 'Valid Sunday delivery date is required.');
    }
    if (parsedDate.getUTCDay() !== 0) {
      throw new ApiError(400, 'NOT_A_SUNDAY', 'Sunday with Zisti can only be scheduled for a Sunday.');
    }

    const order = {
      id: `SUN-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: cid,
      packageId: SUNDAY_FAMILY_PACKAGE.id,
      packageName: SUNDAY_FAMILY_PACKAGE.name,
      sundayDate,
      foodPreference,
      specialInstructions: specialInstructions.trim(),
      deliveryAddress: deliveryAddress.trim(),
      totalPrice: SUNDAY_FAMILY_PACKAGE.price,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    this.state.sundayFamilyOrders.unshift(order);
    this._persist();
    return order;
  }
}

module.exports = {
  ZistiBackendService,
  ApiError,
  QUALIFYING_MIN_AMOUNT,
};
