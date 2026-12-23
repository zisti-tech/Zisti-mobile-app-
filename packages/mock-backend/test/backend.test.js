const test = require('node:test');
const assert = require('node:assert/strict');
const { ZistiBackendService } = require('../src/services/zistiBackendService');
const { createServer } = require('../src/index');

const CUSTOMER = 'cust-101';
const OTHER_CUSTOMER = 'cust-202';

test('1 & 2. ₹199 order does NOT qualify; ₹200 completed order unlocks piece 1', async () => {
  const svc = new ZistiBackendService();

  const res199 = await svc.qualifyOrder({
    customerId: CUSTOMER,
    orderId: 'ORD-199',
    orderAmount: 199,
    orderStatus: 'DELIVERED',
  });
  assert.equal(res199.qualified, false);
  assert.equal(res199.reason, 'MINIMUM_ORDER_VALUE_NOT_MET');
  assert.equal(res199.status.currentCard.piecesUnlocked, 0);

  const res200 = await svc.qualifyOrder({
    customerId: CUSTOMER,
    orderId: 'ORD-200',
    orderAmount: 200,
    orderStatus: 'DELIVERED',
  });
  assert.equal(res200.qualified, true);
  assert.equal(res200.pieceUnlocked, 1);
  assert.equal(res200.status.currentCard.piecesUnlocked, 1);
});

test('3 & 4. Four qualifying orders unlock one complete card; scratching generates one unique code and prevents replay', async () => {
  const svc = new ZistiBackendService();

  for (let i = 1; i <= 4; i += 1) {
    const res = await svc.qualifyOrder({
      customerId: CUSTOMER,
      orderId: `ORD-Q-${i}`,
      orderAmount: 250,
      orderStatus: 'COMPLETED',
    });
    assert.equal(res.qualified, true);
    assert.equal(res.pieceUnlocked, i);
    if (i < 4) assert.equal(res.cardReadyToScratch, false);
    if (i === 4) assert.equal(res.cardReadyToScratch, true);
  }

  // Same order ID must not double-count
  const replayOrder = await svc.qualifyOrder({
    customerId: CUSTOMER,
    orderId: 'ORD-Q-4',
    orderAmount: 500,
    orderStatus: 'DELIVERED',
  });
  assert.equal(replayOrder.qualified, false);
  assert.equal(replayOrder.duplicate, true);

  const scratchRes = await svc.scratchCard({
    customerId: CUSTOMER,
    cardId: 'card-cust-101-1',
  });
  assert.equal(scratchRes.success, true);
  assert.match(scratchRes.rewardCode.code, /^ZISTI-[A-Z0-9]{5}$/);
  assert.equal(scratchRes.card.status, 'AVAILABLE');

  // Re-scratching same card must fail and never generate an extra code
  await assert.rejects(
    () => svc.scratchCard({ customerId: CUSTOMER, cardId: 'card-cust-101-1' }),
    (err) => err.code === 'CARD_ALREADY_SCRATCHED'
  );
});

test('5, 6, 7, 8. Independent cards, unique codes, single-use redemption, and race-condition protection', async () => {
  const svc = new ZistiBackendService();

  // Unlock & scratch Card 1
  for (let i = 1; i <= 4; i += 1) {
    await svc.qualifyOrder({
      customerId: CUSTOMER,
      orderId: `C1-${i}`,
      orderAmount: 200,
      orderStatus: 'DELIVERED',
    });
  }
  const s1 = await svc.scratchCard({ customerId: CUSTOMER, cardId: 'card-cust-101-1' });
  const code1 = s1.rewardCode.code;

  // Unlock & scratch Card 2
  for (let i = 1; i <= 4; i += 1) {
    await svc.qualifyOrder({
      customerId: CUSTOMER,
      orderId: `C2-${i}`,
      orderAmount: 350,
      orderStatus: 'COMPLETED',
    });
  }
  const s2 = await svc.scratchCard({ customerId: CUSTOMER, cardId: 'card-cust-101-2' });
  const code2 = s2.rewardCode.code;

  // Scenario 7: Different codes for Card 1 and Card 2
  assert.notEqual(code1, code2);

  // Another customer cannot redeem code1
  await assert.rejects(
    () => svc.redeemRewardCode({ customerId: OTHER_CUSTOMER, code: code1, orderReference: 'ORD-HACK' }),
    (err) => err.code === 'CODE_OWNER_MISMATCH'
  );

  // Scenario 5: Redeeming code1 marks it USED and keeps Card 2 AVAILABLE
  const r1 = await svc.redeemRewardCode({
    customerId: CUSTOMER,
    code: code1,
    orderReference: 'ORD-RED-1',
    orderAmount: 300,
  });
  assert.equal(r1.success, true);
  assert.equal(r1.rewardCode.status, 'USED');
  assert.equal(r1.rewardCode.orderReference, 'ORD-RED-1');

  const statusAfter = svc.getRewardsStatus(CUSTOMER);
  const card1 = statusAfter.cards.find((c) => c.cardNumber === 1);
  const card2 = statusAfter.cards.find((c) => c.cardNumber === 2);
  assert.equal(card1.status, 'REDEEMED');
  // Scenario 8: Redeeming Card 1's code must NOT redeem Card 2
  assert.equal(card2.status, 'AVAILABLE');

  // Scenario 6: First code must not work again
  await assert.rejects(
    () => svc.redeemRewardCode({ customerId: CUSTOMER, code: code1, orderReference: 'ORD-RED-2' }),
    (err) => err.code === 'CODE_ALREADY_USED'
  );

  // Simultaneous redemption attempts on code2: only one succeeds
  const results = await Promise.allSettled([
    svc.redeemRewardCode({ customerId: CUSTOMER, code: code2, orderReference: 'ORD-RACE-A' }),
    svc.redeemRewardCode({ customerId: CUSTOMER, code: code2, orderReference: 'ORD-RACE-B' }),
  ]);
  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
});

test('9. Failed, cancelled, and refunded orders must not generate rewards', async () => {
  const svc = new ZistiBackendService();

  for (const badStatus of ['CANCELLED', 'FAILED', 'REFUNDED', 'PLACED']) {
    const res = await svc.qualifyOrder({
      customerId: CUSTOMER,
      orderId: `ORD-BAD-${badStatus}`,
      orderAmount: 500,
      orderStatus: badStatus,
    });
    assert.equal(res.qualified, false);
    assert.equal(res.reason, 'ORDER_NOT_COMPLETED');
  }
  assert.equal(svc.getRewardsStatus(CUSTOMER).completedQualifyingOrders, 0);
});

test('10, 11, 12. Meal Pass ₹100 deposit -> ₹110 total; failed payments do not credit; duplicate callbacks do not double-credit; debit prevents negative balance', async () => {
  const svc = new ZistiBackendService();

  // Scenario 11: Failed & cancelled payments must not credit deposit or bonus
  const failed = await svc.processMealPassDeposit({
    customerId: CUSTOMER,
    amount: 500,
    paymentStatus: 'FAILED',
    paymentReference: 'PAY-FAIL-1',
    idempotencyKey: 'IDEM-FAIL-1',
  });
  assert.equal(failed.credited, false);
  assert.equal(failed.bonusCredited, 0);
  assert.equal(failed.wallet.totalBalance, 0);

  const cancelled = await svc.processMealPassDeposit({
    customerId: CUSTOMER,
    amount: 200,
    paymentStatus: 'CANCELLED',
    paymentReference: 'PAY-CAN-1',
    idempotencyKey: 'IDEM-CAN-1',
  });
  assert.equal(cancelled.credited, false);
  assert.equal(cancelled.wallet.totalBalance, 0);

  // Scenario 10: ₹100 successful deposit -> ₹10 bonus -> ₹110 total
  const ok = await svc.processMealPassDeposit({
    customerId: CUSTOMER,
    amount: 100,
    paymentStatus: 'SUCCESS',
    paymentReference: 'PAY-OK-100',
    idempotencyKey: 'IDEM-OK-100',
  });
  assert.equal(ok.credited, true);
  assert.equal(ok.depositedAmount, 100);
  assert.equal(ok.bonusCredited, 10);
  assert.equal(ok.wallet.depositedBalance, 100);
  assert.equal(ok.wallet.bonusBalance, 10);
  assert.equal(ok.wallet.totalBalance, 110);

  // Scenario 12: Duplicate payment callback with same idempotencyKey or paymentReference must not duplicate credit
  const dup1 = await svc.processMealPassDeposit({
    customerId: CUSTOMER,
    amount: 100,
    paymentStatus: 'SUCCESS',
    paymentReference: 'PAY-OK-100',
    idempotencyKey: 'IDEM-OK-100',
  });
  assert.equal(dup1.duplicate, true);
  assert.equal(svc.getWallet(CUSTOMER).totalBalance, 110);

  const dup2 = await svc.processMealPassDeposit({
    customerId: CUSTOMER,
    amount: 100,
    paymentStatus: 'SUCCESS',
    paymentReference: 'PAY-OK-100',
    idempotencyKey: 'DIFFERENT-KEY-SAME-PAYREF',
  });
  assert.equal(dup2.duplicate, true);
  assert.equal(svc.getWallet(CUSTOMER).totalBalance, 110);

  // Wallet debit & negative balance guard
  await assert.rejects(
    () => svc.debitWallet({ customerId: CUSTOMER, amount: 150, orderReference: 'ORD-TOO-MUCH' }),
    (err) => err.code === 'INSUFFICIENT_WALLET_BALANCE'
  );
  const debit = await svc.debitWallet({ customerId: CUSTOMER, amount: 60, orderReference: 'ORD-PAY-60' });
  assert.equal(debit.wallet.totalBalance, 50);
});

test('13 & 14. Food Packages subscriptions/orders & HTTP API integration', async () => {
  const svc = new ZistiBackendService();
  const { server } = createServer({ service: svc });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Unauthenticated request rejected
    const unauth = await fetch(`${baseUrl}/api/rewards/status`);
    assert.equal(unauth.status, 401);

    // Monthly Lunch Box subscription
    const subRes = await fetch(`${baseUrl}/api/packages/monthly-lunch/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-customer-id': CUSTOMER },
      body: JSON.stringify({
        planId: 'mlb-veg-22',
        startDate: '2026-12-21',
        deliveryAddress: '123 HSR Layout, Bangalore',
        mealPreference: 'VEG',
      }),
    });
    assert.equal(subRes.status, 201);
    const subData = await subRes.json();
    assert.equal(subData.subscription.status, 'ACTIVE');
    assert.equal(subData.subscription.startDate, '2026-12-21');

    // Mini Party Box (10-20 guests)
    const partyRes = await fetch(`${baseUrl}/api/packages/mini-party/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-customer-id': CUSTOMER },
      body: JSON.stringify({
        packageId: 'mpb-15',
        guestCount: 15,
        eventDate: '2026-12-26',
        deliveryTime: '07:30 PM',
        deliveryAddress: 'Clubhouse HSR Layout',
        specialInstructions: 'Less spicy starters',
      }),
    });
    assert.equal(partyRes.status, 201);
    const partyData = await partyRes.json();
    assert.equal(partyData.order.guestCount, 15);
    assert.equal(partyData.order.totalPrice, 3699 + Math.round(3699 * 0.05));

    // School / Office Lunch Box
    const schoolRes = await fetch(`${baseUrl}/api/packages/school-office/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-customer-id': CUSTOMER },
      body: JSON.stringify({
        planId: 'sop-office-exec',
        frequency: 'DAILY',
        organizationName: 'Zisti Tech Park',
        deliveryLocation: 'Outer Ring Road, Bellandur',
        boxCount: 10,
        deliveryDate: '2026-12-22',
        deliveryTime: '12:45 PM',
      }),
    });
    assert.equal(schoolRes.status, 201);
    const schoolData = await schoolRes.json();
    assert.equal(schoolData.order.totalPrice, 1690);

    // Sunday with Zisti (non-Sunday rejected; Sunday accepted)
    const nonSunday = await fetch(`${baseUrl}/api/packages/sunday/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-customer-id': CUSTOMER },
      body: JSON.stringify({
        sundayDate: '2026-12-21', // Monday
        deliveryAddress: 'Home HSR',
      }),
    });
    assert.equal(nonSunday.status, 400);

    const sundayRes = await fetch(`${baseUrl}/api/packages/sunday/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-customer-id': CUSTOMER },
      body: JSON.stringify({
        sundayDate: '2026-12-20', // Sunday
        foodPreference: 'STANDARD_WITH_NON_VEG',
        specialInstructions: 'Include extra raita',
        deliveryAddress: 'Home HSR',
      }),
    });
    assert.equal(sundayRes.status, 201);
    const sundayData = await sundayRes.json();
    assert.equal(sundayData.order.totalPrice, 1499);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
