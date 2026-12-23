# Zisti Task 06M — Push Notifications & Real-Time Delivery Offers Report

> **Scope:** Delivery Partner Backend (`apps/backend`) & Expo Delivery Partner App (`apps/delivery-app`). Customer and Restaurant cloud systems were not modified.

---

## 1. Files Created & Modified

- **Backend (`apps/backend`):**
  - **Created:** `src/database/migrations/0008_partner_push_notifications.sql` (`partner_push_tokens`, `partner_offer_notifications` with `UNIQUE (assignment_id, partner_id)`)
  - **Created:** `src/services/pushProvider.ts`, `src/repositories/partnerNotificationRepository.ts`, `src/modules/partnerNotifications/partnerNotificationService.ts`, `src/routes/partnerNotificationRoutes.ts`, `test/partner-notifications.test.mjs`
  - **Modified:** `src/routes/index.ts`, `test/schema-migration.test.mjs`
- **Mobile (`apps/delivery-app`):**
  - **Created:** `services/pushNotificationService.ts`
  - **Modified:** `services/deliveryDispatchService.ts`, `store/deliveryStore.ts`, `store/partnerAuthStore.ts`, `app/_layout.tsx`, `app/offer.tsx`

---

## 2. Backend Notification Endpoints (`/api/v1/partner/notifications`)

- `POST /token` — Registers/updates an Expo push token (`ExponentPushToken[...]` / `ExpoPushToken[...]`) for the authenticated partner.
- `DELETE /token` & `POST /token/remove` — Removes only tokens owned by `req.partnerAuth.partnerId`.
- `GET /preferences` — Returns `offersEnabled` and `activeTokenCount` for the authenticated partner.

---

## 3. Offer Notification Flow & Security

- **Eligibility:** `PartnerNotificationService.notifyEligiblePartnersForOffer` notifies only `APPROVED` + `is_online = TRUE` partners with active tokens, skipping expired or non-`OFFERED` assignments.
- **Deduplication:** `partner_offer_notifications` (`UNIQUE (assignment_id, partner_id)`) prevents duplicate notifications for the same assignment/partner pair.
- **Privacy:** Push payloads include only `{ type: 'DELIVERY_OFFER', assignmentId, orderId, pickupName, payoutAmount, expiresAt }` — **never** customer name, phone number, or drop-off address.
- **Authoritative State:** Tapping a notification opens `/offer?offerId=...` and calls `fetchOfferById` (`GET /api/v1/deliveries/offers/:offerId`) to fetch live backend state rather than trusting push payload freshness.

---

## 4. Tests & Results

- **`apps/backend` Build (`npm run build`):** Passed (0 errors).
- **`apps/backend` Tests (`npm test`):** **24 / 24 passed, 0 failed** across all 9 suites (including `partner-notifications.test.mjs`: 2/2 with mocked repository and mock/unconfigured push provider; no live PostgreSQL or Expo Push API calls).
- **`apps/delivery-app` TypeScript (`npx tsc -p apps/delivery-app/tsconfig.json --noEmit`):** Passed (0 errors).
- **`apps/delivery-app` Push Tests (`run_delivery_06m_push_tests.cjs`):** **3 / 3 passed, 0 failed** (payload validation, unconfigured fail-closed + logout cleanup, and layout/offer/store wiring). Real device APNs/FCM delivery was **not** tested.

---

## 5. Configuration Requirements & Limitations

- Install `expo-notifications` (`npx expo install expo-notifications`) in `apps/delivery-app` and configure EAS project / Android FCM / iOS APNs credentials before physical-device push testing.
- Configure `EXPO_PUSH_ACCESS_TOKEN` and wire live `https://exp.host/--/api/v2/push/send` transport inside `apps/backend/src/services/pushProvider.ts` when ready to send real push notifications.
- Execute PostgreSQL migrations `0002`–`0008` once `DATABASE_URL` is configured.
