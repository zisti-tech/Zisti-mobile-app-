# ZISTI CLOUD INTEGRATION ROADMAP

**Target Cloud Backend:** `/root/zisti-app/backend` (`zisti-backend` on `191.215.60.73`)  
**Safety Rule:** Never modify or restart Smart QR, Nginx, or shared services; work in an isolated staging/dev copy before deploying `zisti-backend`.

---

## Priority 0 — Critical Security & Infrastructure Prerequisites
1. **Fix `apps/delivery-app` Guest Bypass:** Gate `loginAsGuest()` / `Continue as Guest →` in `app/index.tsx`, `store/partnerAuthStore.ts`, and `app/(tabs)/_layout.tsx` behind `__DEV__` (or remove).
2. **Replace Cloud Hardcoded OTP & Stubbed Queue (`/root/zisti-app/backend`):**
   - Replace `otp === "123456"` in `src/controllers/auth.controller.ts` with real generated OTPs + expiry/attempt limits + `/api/auth/otp/send` + SMS provider.
   - Replace the `console.log` + `setTimeout` stub in `src/utils/queue.ts` (`SendPartnerCredentials`) with a real transactional email provider (SMTP / Resend / SendGrid) for partner credentials, email verification, and password reset.
3. **Configure Mobile `.env` Variables:** Set `EXPO_PUBLIC_*` base URLs for Customer, Restaurant, and Delivery apps pointing to the Zisti cloud HTTPS API domain.

---

## Priority 1 — Core Three-App Integration
4. **Customer App (`apps/customer-app`) Integration:**
   - Replace `MOCK_RESTAURANTS` reads on Home, Search, Restaurant, and Dish screens with `GET /api/restaurants` and `GET /api/restaurants/:id`.
   - Wire `addressStore.ts` and `edit-profile.tsx` to `/api/users/profile` and `/api/users/addresses*`.
   - Wire `cart.tsx` & `rewards.tsx` to `/api/coupons*` and `/api/scratch/*`.
   - Align `authService.ts` base URL to `/api` and `orderService.ts` to `/api/orders/*`, plus `socket.io` tracking client.
5. **Restaurant App (`apps/restaurant-app`) Integration:**
   - Align `restaurantAuthService.ts` to `/api/auth/login`, `/api/auth/me`, and `/api/partners/apply` (plus email verification / password reset once added to cloud).
   - Build `restaurantOperationsService.ts` connecting `restaurantStore.ts` to `/api/restaurants/my-restaurant*`, `/api/restaurants/dishes*`, `/api/restaurants/my-orders`, `/api/restaurants/my-payout-summary`, `/api/restaurants/:id/reviews`, and `/api/orders/:id/{status,handover,complete}`.
6. **Delivery Partner App (`apps/delivery-app`) Backend Alignment:**
   - Choose and finalize topology:
     - **Option A (Recommended):** Deploy `apps/backend` for Delivery Partner features (KYC docs, earnings, payouts, push, SOS/support) and bridge order dispatch webhooks with `/root/zisti-app/backend` (`/api/orders/*` & `/api/riders/*`), OR
     - **Option B:** Align `apps/delivery-app` services to `/api/riders/*` on `/root/zisti-app/backend` and port earnings, payouts, KYC upload, push tokens, and SOS/support to `/root/zisti-app/backend`.

---

## Priority 2 — Missing Cloud Endpoints & Build Config
7. **Cloud Enhancements:** Add Cloudinary signed upload endpoint (keys already exist in `.env`), restaurant review-reply endpoint, restaurant analytics endpoint, and refresh/logout endpoints.
8. **EAS Build Readiness:** Add `apps/restaurant-app/eas.json` and explicit `expo-secure-store` plugin in `apps/restaurant-app/app.json` & `package.json`.

---

## Priority 3 — End-to-End Verification
9. Run physical-device iOS & Android tests across all 3 apps against the live cloud backend: customer order creation -> restaurant accept/prepare/handover -> rider accept/pickup/deliver with OTP & live GPS -> payout & review.
