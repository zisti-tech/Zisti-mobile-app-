# Zisti Task 06L — Delivery Partner Mobile-to-Backend Integration Report

> **Scope:** `apps/delivery-app` integration with `apps/backend` (Delivery Partner Backend only). Customer and Restaurant cloud systems were not modified.

---

## 1. Screens & Modules Inspected

- **Authentication:** `app/index.tsx`, `app/(auth)/login.tsx`, `register.tsx`, `otp.tsx`, `recovery.tsx`, `approval-status.tsx`, `store/partnerAuthStore.ts`, `services/partnerAuthService.ts`, `services/partnerSessionStorage.ts`
- **Onboarding:** `app/(auth)/onboarding.tsx`, `services/onboardingService.ts`, `utils/onboardingValidation.ts`
- **Dashboard & Availability:** `app/(tabs)/index.tsx`, `store/deliveryStore.ts`, `services/deliveryDispatchService.ts`
- **Delivery Offers:** `app/offer.tsx`, `store/deliveryStore.ts`
- **Navigation & Lifecycle & OTP:** `app/navigation.tsx`, `app/complete.tsx`, `store/deliveryStore.ts`
- **Orders, Earnings & Profile:** `app/(tabs)/orders.tsx`, `app/(tabs)/earnings.tsx`, `app/(tabs)/profile.tsx`, `services/partnerEarningsService.ts`, `utils/ordersListHelpers.ts`, `utils/earningsHelpers.ts`, `utils/profileHelpers.ts`

---

## 2. APIs Connected & Screen-by-Screen Alignment

| Screen | Backend Endpoints Connected | State & Error Behavior |
| --- | --- | --- |
| **Auth & Session (`partnerAuthStore.ts`)** | `POST /partner/auth/register`, `/otp/send`, `/otp/verify`, `/refresh`, `/logout`, `GET /session` | SecureStore persistence; added `refreshSessionTokens()` + single-flight `apiClient.ts` refresh for `GET` requests |
| **Onboarding (`onboardingService.ts`)** | `GET /partner/onboarding`, `POST /draft`, `POST /documents`, `POST /submit`, `GET /status`, `GET /rejections`, `POST /resubmit` | Fails closed (`ENDPOINT_NOT_CONFIGURED`) when env URL is unset; nested error messages unwrapped cleanly |
| **Dashboard (`app/(tabs)/index.tsx`)** | `GET/PUT /partner/availability`, `GET /deliveries/active`, `GET /earnings?period=TODAY` | Replaced local `toggleDuty()` with `toggleDutyRemote()`; added pull-to-refresh; displays `--` when unavailable |
| **Offers (`app/offer.tsx`)** | `POST /deliveries/offers/:id/accept`, `POST /deliveries/offers/:id/reject` | Replaced local `acceptOffer`/`declineOffer` with `acceptOfferRemote`/`declineOfferRemote`; never navigates on failure |
| **Navigation & GPS (`app/navigation.tsx`)** | `POST /deliveries/:id/stage`, `POST /deliveries/:id/location` | Advances stage only after server confirmation; foreground GPS watch starts/stops with screen lifecycle |
| **Completion (`app/complete.tsx`)** | `POST /deliveries/:id/complete` | Sends `Bearer` token; never prefills OTP; fails closed (`BACKEND_UNAVAILABLE`) when backend is unconfigured |
| **Orders (`app/(tabs)/orders.tsx`)** | `GET /deliveries/active`, `GET /earnings?period=MONTH` | Pull-to-refresh + deduplication (`partitionDeliveryOrders`); preserves `__DEV__` fixtures only in `__DEV__` |
| **Earnings (`app/(tabs)/earnings.tsx`)** | `GET /earnings?period=TODAY\|WEEK\|MONTH` | Pull-to-refresh + retry; keeps `EMPTY` (0) vs `UNAVAILABLE` (`--`) distinct |
| **Profile (`app/(tabs)/profile.tsx`)** | `GET /partner/onboarding` | Hydrates DOB, address, vehicle, and masked bank summary when connected; SOS/Support/Insurance remain honestly unavailable |

---

## 3. Files Created & Modified (`apps/delivery-app`)

- **Created:** `services/apiClient.ts` (shared authenticated HTTP client with timeout, nested error extraction, and single-flight `GET` token refresh).
- **Modified:** `store/partnerAuthStore.ts`, `app/(tabs)/index.tsx`, `app/offer.tsx`, `app/(tabs)/orders.tsx`, `app/(tabs)/profile.tsx`.

---

## 4. Local vs Remote State Corrections

1. **Home Dashboard (`index.tsx`):** Previously toggled `isOnline` locally via `toggleDuty()`. Now calls `toggleDutyRemote()` (`PUT /partner/availability`) and syncs `syncAvailability()` + `refreshActiveAssignment()` on load/refresh.
2. **Offer Modal (`offer.tsx`):** Previously mutated `activeDelivery` locally via `acceptOffer()`. Now calls `acceptOfferRemote(offer.id)` when `EXPO_PUBLIC_DELIVERY_API_URL` is set and blocks navigation on API failure.
3. **Token Refresh (`partnerAuthStore.ts` + `apiClient.ts`):** Added `refreshSessionTokens()` and single-flight `GET` retry on `401`, avoiding blind retries on non-idempotent `POST`/`PUT` mutations.
4. **Orders & Profile (`orders.tsx`, `profile.tsx`):** Connected remote active/completed history and onboarding profile hydration when backend URLs are configured.

---

## 5. Missing Integrations & Features Blocked by External Infrastructure

- **Push / WebSocket Incoming Offer Stream:** `offer.tsx` & `fetchAvailableOffers()` poll/fetch when triggered; real-time push/socket delivery of new offers is not yet implemented.
- **Standalone Completed/Cancelled Orders Endpoint:** `orders.tsx` currently hydrates completed trips from `/earnings?period=MONTH` (cancelled history requires a dedicated `/deliveries/history` endpoint once external order cancellation ingestion exists).
- **External Infrastructure Still Required:**
  - PostgreSQL migrations `0002`–`0007` + `DATABASE_URL`, `JWT_SECRET`, `PARTNER_BANK_ENCRYPTION_KEY`.
  - Live SMS gateway (`SMS_PROVIDER*`), private object storage (`PRIVATE_STORAGE_*`), and Customer/Restaurant cloud webhook integration.
  - Emergency SOS, Partner Help & Support, and Partner Insurance backend endpoints.
