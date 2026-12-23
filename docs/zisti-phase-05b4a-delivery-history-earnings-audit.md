# ZISTI PHASE 5B.4A — DELIVERY HISTORY & EARNINGS AUDIT

**Date:** 2026-12-23  
**Mode:** Read-Only Audit (no source, backend, DB, `.env`, or VPS changes)  
**Target Application:** `apps/delivery-app`  
**Cloud Backend Reference:** `/root/zisti-app/backend` (`pm2: zisti-backend`)

---

## 1. Files & API Routes Inspected

### Mobile Files (`apps/delivery-app`)
- [app/(tabs)/orders.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(tabs)/orders.tsx) — Active, Completed, and Cancelled delivery tabs; calls `deliveryDispatchService.getDeliveryHistory()`.
- [app/(tabs)/earnings.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(tabs)/earnings.tsx) — Period selector (`TODAY`, `WEEK`, `MONTH`), summary card, breakdown, chart, trip history, payout status, and bank account cards; calls `partnerEarningsService.fetchEarningsDashboard()`.
- [app/(tabs)/index.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(tabs)/index.tsx) — Today's Performance card calling `partnerEarningsService.fetchEarningsDashboard({ period: 'TODAY' })`.
- [services/partnerEarningsService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/partnerEarningsService.ts) — Targets `GET /earnings?period=...`.
- [services/deliveryDispatchService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/deliveryDispatchService.ts) — Maps `GET /api/riders/orders` into `getDeliveryHistory()` for terminal orders (`DELIVERED`/`COMPLETED`/`CANCELLED`).
- [utils/earningsHelpers.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/utils/earningsHelpers.ts) — `buildEarningsViewModel()` & `RemoteEarningsPayload` contract.

### Cloud Backend Routes (`/root/zisti-app/backend`)
- Confirmed rider routes: `GET /api/riders/me`, `PATCH /api/riders/status`, `PATCH /api/riders/location`, `GET /api/riders/orders`, `POST /api/riders/orders/:id/accept`, `POST /api/riders/orders/:id/reject`, `PATCH /api/riders/orders/:id/pickup`, `PATCH /api/riders/orders/:id/complete`.

---

## 2. Backend Capability Verification Matrix

| Capability | Cloud Backend Support | Exact Endpoint & Method | Auth | Usable Today? | Mobile Status |
|---|---|---|---|---|---|
| 1. Rider delivery history | **Partial** (via rider orders list) | `GET /api/riders/orders` | Bearer JWT (`RIDER`) | **Yes** (filtered in `deliveryDispatchService.getDeliveryHistory`) | Wired in `orders.tsx` |
| 2. Completed delivery details | **Partial** (summary fields in order list) | `GET /api/riders/orders` | Bearer JWT (`RIDER`) | **Yes** (`id`, `status`, `deliveryFee`, `address`, `restaurant`, `createdAt`) | Mapped in `orders.tsx` |
| 3. Rider earnings summary | **Missing** | None (`/api/earnings` does not exist on cloud) | N/A | **No** | `partnerEarningsService` calls non-existent `/earnings` |
| 4. Per-delivery earnings | **Partial** (`deliveryFee` on completed orders only; no breakdown/incentive ledger) | Derived from `GET /api/riders/orders` | Bearer JWT (`RIDER`) | **Derived only** | `earnings.tsx` waits on `/earnings` |
| 5. Payout history | **Missing** | None | N/A | **No** | `PayoutStatusCard` shows unavailable |
| 6. Payout status | **Missing** | None | N/A | **No** | Unavailable |
| 7. Settlement details | **Missing** | None | N/A | **No** | Unavailable |
| 8. Date-wise earnings | **Missing** (only `createdAt` on `/api/riders/orders`) | None | N/A | **No** | Unavailable |
| 9. Weekly / monthly earnings | **Missing** | None | N/A | **No** | `WEEK`/`MONTH` endpoints missing |
| 10. Incentives & bonuses | **Missing** | None | N/A | **No** | Unavailable |

---

## 3. Mobile Mock-Data & State Findings

- **No hardcoded fake earnings/payouts in production:** `earningsHelpers.ts` (`buildEarningsViewModel`) returns `availability: 'UNAVAILABLE'` when `remoteData` is `null` and `backendConfigured` is `false` or API fails, displaying `--` and empty states cleanly.
- **Mismatch in `partnerEarningsService.ts`:** Currently calls `GET /earnings?period=...` on `EXPO_PUBLIC_DELIVERY_API_URL`, which returns `404` on `/root/zisti-app/backend` (because `/api/earnings` does not exist on cloud!). This causes `earnings.tsx` and `index.tsx` (`Today's Performance`) to show an HTTP 404 error instead of deriving honest trip totals or showing a clean unavailable state for unsupported payout/incentive features.
- **Loading, Empty & Error States:**
  - `orders.tsx` already has loading (`isLoading`), error + retry (`historyError`), pull-to-refresh, and empty states.
  - `earnings.tsx` has loading/refreshing, error/retry (`EarningsSummaryCard`), and empty states.

---

## 4. Recommended Implementation Plan (Phase 5B.4B — Supported APIs Only)

1. **Delivery History (`orders.tsx`):** Keep using `deliveryDispatchService.getDeliveryHistory()` backed by `GET /api/riders/orders` (filtering `DELIVERED`/`COMPLETED`/`CANCELLED`), with clean loading, empty, error, and retry states.
2. **Earnings & Today's Performance (`partnerEarningsService.ts`, `earnings.tsx`, `index.tsx`):**
   - Stop calling non-existent `GET /earnings?period=...` on cloud unless a dedicated earnings URL (`EXPO_PUBLIC_EARNINGS_API_URL`) is explicitly configured.
   - Optionally derive **completed-trip delivery fee totals** (`totalEarnings`, `completedDeliveries`, and per-trip `transactions`) strictly from `GET /api/riders/orders` for `TODAY` / `WEEK` / `MONTH` (clearly labelled as trip delivery fees from completed orders), while keeping **payouts, settlements, bank details, incentives, bonuses, and breakdowns** honestly unavailable (`null` / empty) until backend endpoints exist.

---

## 5. Features Waiting for Backend Development

- Dedicated `GET /api/riders/earnings` (with base pay, distance pay, incentives, bonuses, deductions)
- Payout & settlement ledger (`GET /api/riders/payouts`, UTR references, payout status)
- Linked bank account summary

---

## 6. Testing Limitations

- Audit was strictly read-only; no runtime calls were executed against `/root/zisti-app/backend` and no files were modified.
