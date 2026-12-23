# ZISTI — PHASE 7B.1: BACKEND ORDER STATUS & OTP CONTRACT VERIFICATION

**Date:** 2026-12-23  
**Mode:** Strictly READ-ONLY Inspection (no code, DB, `.env`, or order modifications)  
**Backend Target:** `/root/zisti-app/backend` (`191.215.60.73`)

---

## 1. Backend Source Access Status

- **SSH Check (`ssh -o BatchMode=yes root@191.215.60.73`):** Returned `Permission denied (publickey,password)`.
- **Local Workspace Search (`find /Users/sujithd.n/Desktop/Zisti -maxdepth 5`):** Confirmed `schema.prisma`, `order.controller.ts`, `restaurant.controller.ts`, and `rider.controller.ts` for `/root/zisti-app/backend` are not present in the local workspace.
- Because direct non-interactive SSH access to `/root/zisti-app/backend` is unavailable in this session, exact file line numbers in `prisma/schema.prisma`, `order.controller.ts`, `restaurant.controller.ts`, and `rider.controller.ts` are **BLOCKED** until SSH access or a local read-only snapshot of `/root/zisti-app/backend/src` is provided.
- Findings below clearly distinguish what was **VERIFIED** in prior workspace audit docs (`docs/zisti-phase-03a-customer-integration-plan.md`, `docs/zisti-backend-api-contract-matrix.md`, `docs/zisti-phase-04a-restaurant-integration-audit.md`) from what remains **NOT VERIFIED / BLOCKED**.

---

## 2. Order Status Contract

### Confirmed vs Unverified Statuses
- `PLACED` — **VERIFIED** (from Phase 3A report `docs/zisti-phase-03a-customer-integration-plan.md:39`)
- `ACCEPTED` — **VERIFIED** (`docs/zisti-phase-03a-customer-integration-plan.md:39`)
- `PREPARING` — **VERIFIED** (`docs/zisti-phase-03a-customer-integration-plan.md:39`)
- `READY_FOR_PICKUP` — **NOT VERIFIED** (not listed in Phase 3A cloud status summary; requires direct inspection of `prisma/schema.prisma` and `PATCH /api/orders/:id/status`)
- `OUT_FOR_DELIVERY` — **VERIFIED** (`docs/zisti-phase-03a-customer-integration-plan.md:39`)
- `DELIVERED` — **VERIFIED** (`docs/zisti-phase-03a-customer-integration-plan.md:39`)
- `CANCELLED` — **VERIFIED** (`docs/zisti-phase-03a-customer-integration-plan.md:39`)

### Transition Table

| Current Status | Requested Status | Endpoint | Allowed / Rejected | Status & Evidence |
|---|---|---|---|---|
| `PLACED` | `ACCEPTED` | `PATCH /api/orders/:id/status` | Expected Allowed (`PARTNER`) | **NOT VERIFIED** line-by-line (handler code blocked by SSH) |
| `PLACED` | `CANCELLED` | `PATCH /api/orders/:id/cancel` / `:id/status` | Allowed (`CUSTOMER` / `PARTNER`) | **VERIFIED** (Customer cancel wired in Phase 3A/3B.3) |
| `ACCEPTED` | `PREPARING` | `PATCH /api/orders/:id/status` | Expected Allowed (`PARTNER`) | **NOT VERIFIED** line-by-line (handler code blocked by SSH) |
| `PREPARING` | `READY_FOR_PICKUP` | `PATCH /api/orders/:id/status` | **Uncertain** | **NOT VERIFIED** (`READY_FOR_PICKUP` not in Phase 3A status list) |
| `PREPARING` / `READY_FOR_PICKUP` | Handover (`OUT_FOR_DELIVERY`?) | `PATCH /api/orders/:id/handover` | Implemented (`PARTNER`) | **NOT VERIFIED** line-by-line (`docs/zisti-backend-api-contract-matrix.md:31`) |
| Assigned Rider | `OUT_FOR_DELIVERY` | `PATCH /api/riders/orders/:id/pickup` | Implemented (`RIDER`, `pickupOtp`) | **VERIFIED** contract (`docs/zisti-delivery-backend-integration-audit.md:25`) |
| `OUT_FOR_DELIVERY` | `DELIVERED` | `PATCH /api/riders/orders/:id/complete` | Implemented (`RIDER`, `deliveryOtp`) | **VERIFIED** contract (`docs/zisti-delivery-backend-integration-audit.md:25`) |

---

## 3. Pickup OTP (`pickupOtp`) Contract

- **Generation (`VERIFIED` at high level):** 4-digit `pickupOtp` and `deliveryOtp` are generated on order creation (`docs/zisti-backend-api-contract-matrix.md:31`).
- **Rider Verification (`VERIFIED` at high level):** `PATCH /api/riders/orders/:id/pickup` verifies `pickupOtp` (`docs/zisti-delivery-backend-integration-audit.md:25`).
- **Restaurant Retrieval & Handover (`BLOCKED` / `NOT VERIFIED`):**
  - Whether `GET /api/restaurants/my-orders` returns `pickupOtp` in its JSON response (or omits it) is **NOT VERIFIED** without reading `restaurant.controller.ts` / `order.controller.ts`.
  - Whether `PATCH /api/orders/:id/handover` requires `{ pickupOtp }` from the partner or generates/reveals it is **NOT VERIFIED** without reading `order.controller.ts`.

---

## 4. Conclusions & Required Next Step

1. **Confirmed Supported Statuses:** `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` (**VERIFIED** from Phase 3A). `READY_FOR_PICKUP` is **NOT VERIFIED**.
2. **Safe Display of `pickupOtp` in Restaurant App:** **NOT VERIFIED** — must not be assumed until `GET /api/restaurants/my-orders` response fields are inspected directly.
3. **Unresolved Blockers:** Direct read-only access to `/root/zisti-app/backend/prisma/schema.prisma`, `src/controllers/order.controller.ts`, `src/controllers/restaurant.controller.ts`, and `src/controllers/rider.controller.ts` is blocked by SSH `Permission denied (publickey,password)`.

**Recommendation:** Provide either SSH access or a read-only copy of the backend `prisma/schema.prisma` and `src/controllers/{order,restaurant,rider}.controller.ts` files (or run the live test with test accounts) to complete line-by-line verification before editing any mobile code in Phase 7B.2.
