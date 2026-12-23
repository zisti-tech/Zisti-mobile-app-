# ZISTI PHASE 5B.2 — RIDER AVAILABILITY & DELIVERY DISPATCH REPORT

**Date:** 2026-12-23  
**Scope:** `apps/delivery-app` only (no backend, DB, `.env`, Customer App, or Restaurant App modifications)  
**References:** `docs/zisti-phase-05a-delivery-integration-audit.md`, `docs/zisti-phase-05b1-delivery-auth-report.md`

---

## 1. Files Created & Modified

### Created
- [run_delivery_5b2_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_delivery_5b2_tests.cjs) — Phase 5B.2 automated tests covering availability, `/riders/orders`, accept/reject, conflict/unauthorized responses, active delivery restoration, duplicate-request guards, and mock-data audit.

### Modified
- [deliveryDispatchService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/deliveryDispatchService.ts) — Aligned endpoints to `GET /api/riders/me`, `PATCH /api/riders/status`, `GET /api/riders/orders`, `POST /api/riders/orders/:id/accept`, `POST /api/riders/orders/:id/reject`, and `PATCH /api/riders/location`; added `mapCloudOrderToDeliveryOffer()`, `mapCloudOrderToActiveDelivery()`, and `mapCloudStatusToTaskStatus()`.
- [deliveryStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/store/deliveryStore.ts) — Added `availableOffers`, `isAvailabilityUpdating`, `isOffersLoading`, `offersError`, `isDispatchActionInFlight`, and `setActiveOffer`; added duplicate-request guards on `toggleDutyRemote()`, `acceptOfferRemote()`, and `declineOfferRemote()`; wired `fetchAvailableOffers()` and `refreshActiveAssignment()` to `GET /api/riders/orders`.
- [index.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(tabs)/index.tsx) — Wired `fetchAvailableOffers()` on mount and pull-to-refresh, and added the `Available Delivery Requests` section with loading, error/retry, empty, and tappable offer cards.

---

## 2. Confirmed Endpoint Mappings

| Feature | Method & Cloud Path | Mobile Caller | Auth |
|---|---|---|---|
| Fetch Rider Status | `GET /api/riders/me` | `deliveryDispatchService.getAvailability` | Bearer JWT (`RIDER`) |
| Toggle Availability | `PATCH /api/riders/status` | `deliveryDispatchService.setAvailability` | Bearer JWT (`RIDER`) |
| List Orders / Offers | `GET /api/riders/orders` | `deliveryDispatchService.listAvailableOffers` | Bearer JWT (`RIDER`) |
| Accept Delivery | `POST /api/riders/orders/:id/accept` | `deliveryDispatchService.acceptOffer` | Bearer JWT (`RIDER`) |
| Reject Delivery | `POST /api/riders/orders/:id/reject` | `deliveryDispatchService.rejectOffer` | Bearer JWT (`RIDER`) |

---

## 3. Availability, Dispatch & Active Delivery Behavior

- **Availability (`PATCH /api/riders/status`):** Requires `canPartnerGoOnDuty(partner.accountStatus)` (`APPROVED`), guards against duplicate calls via `isAvailabilityUpdating`, and updates `isOnline` only after server confirmation.
- **Available Orders (`GET /api/riders/orders`):** Separates unassigned non-terminal orders into `availableOffers` and any rider-assigned non-terminal order into `activeAssignment` (restoring `activeDelivery` on launch/refresh).
- **Accept & Reject:** `acceptOfferRemote()` prevents concurrent dispatch actions (`isDispatchActionInFlight`) and blocks acceptance when `activeDelivery` is already active, surfaces `409 CONFLICT` if another rider claimed the order, and refreshes `fetchAvailableOffers()` on success. `declineOfferRemote()` sends optional `reason` and updates UI only after server confirmation.

---

## 4. Mock Data Removed / Gated

- Verified `deliveryStore.ts`, `deliveryDispatchService.ts`, and `app/(tabs)/index.tsx` contain no `MOCK_` fixtures or simulated delivery offers.

---

## 5. Actual Test Results

All checks ran after the final edit:

| Check | Command | Result |
|---|---|---|
| Delivery App TypeScript | `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict service compile | `npx tsc --strictNullChecks --strictFunctionTypes ... --outDir /tmp/zisti_5b2_check ...` | **Passed** (0 errors) |
| Phase 5B.2 integration tests | `node .../scratch/run_delivery_5b2_tests.cjs` | **Passed** (all assertions passed) |

---

## 6. Remaining Blockers

- **Pickup, Complete & Background GPS Polish:** Aligning `completeDelivery()` (`PATCH /api/riders/orders/:id/complete`), `advanceStageRemote()` (`PATCH /api/riders/orders/:id/pickup`), and unsupported earnings/SOS/push states in **Phase 5B.3**.
