# Zisti Delivery Partner Backend — Proposed API & Database Contract

> **Scope:** **Zisti Delivery Partner Backend only** (`apps/backend`, serving `apps/delivery-app`).  
> **Architecture Boundary:** Customer App and Restaurant App backends are already hosted separately in the cloud and are **not** modified, duplicated, or connected in this phase. All endpoints below are **proposed contracts** for future implementation in `apps/backend`.

---

## 1. Base URL, Versioning & Envelope Conventions

- **Base Path:** `/api/v1` (mounted in `apps/backend/src/app.ts` via `createApiV1Router`)
- **Frontend Env Alignment:** When `EXPO_PUBLIC_PARTNER_AUTH_API_URL`, `EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL`, and `EXPO_PUBLIC_DELIVERY_API_URL` are set to `https://<delivery-api-host>/api/v1`, existing client calls (`/partner/auth/...`, `/partner/onboarding/...`, `/deliveries/...`) resolve directly to `/api/v1/...`.
- **Standard Error Envelope (`apps/backend/src/middleware/errorHandler.ts`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "ERROR_CODE",
      "message": "Human-readable message"
    }
  }
  ```
- **Auth Header:** `Authorization: Bearer <accessToken>`

---

## 2. Proposed API Endpoints

### 2.1 Partner Authentication — `/api/v1/partner/auth`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `POST /api/v1/partner/auth/register` | Register new delivery partner (`REGISTERED`) | Public |
| `POST /api/v1/partner/auth/otp/send` | Send 4-digit SMS OTP with 30s cooldown & 120s expiry | Public |
| `POST /api/v1/partner/auth/otp/verify` | Verify OTP (max 5 attempts) and issue JWT access + refresh tokens | Public |
| `POST /api/v1/partner/auth/recovery` | Initiate account recovery for registered phone/email | Public |
| `GET /api/v1/partner/auth/me` | Fetch authenticated partner identity & current `accountStatus` | Bearer JWT |
| `POST /api/v1/partner/auth/logout` | Revoke active partner session / refresh token | Bearer JWT |

- **Example (`POST /api/v1/partner/auth/otp/send`):**
  - Request: `{ "phone": "+91 9876543210" }`
  - Response (`200`): `{ "message": "OTP sent successfully.", "expiresInSeconds": 120 }`
  - Validation: Valid Indian 10-digit mobile (`^[6-9]\d{9}$` after normalizing `+91`/`0`).
  - Errors: `400 INVALID_PHONE`, `429 COOLDOWN_ACTIVE`, `503 SERVICE_UNAVAILABLE`.
- **Example (`POST /api/v1/partner/auth/otp/verify`):**
  - Request: `{ "phone": "+91 9876543210", "otp": "4821" }`
  - Response (`200`):
    ```json
    {
      "verified": true,
      "accessToken": "<jwt>",
      "refreshToken": "<opaque-or-jwt>",
      "expiresAt": "2026-12-23T10:00:00.000Z",
      "partner": {
        "id": "uuid",
        "name": "Arjun Nair",
        "phone": "+91 9876543210",
        "email": "arjun@example.com",
        "accountStatus": "REGISTERED"
      }
    }
    ```
  - Errors: `400 INVALID_OTP_FORMAT`, `401 INVALID_OTP`, `410 OTP_EXPIRED`, `429 MAX_ATTEMPTS_EXCEEDED`.

---

### 2.2 Partner Profile — `/api/v1/partner/profile`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `GET /api/v1/partner/profile` | Fetch partner personal info, vehicle summary, document statuses, masked bank summary, and today's duty summary | Bearer JWT (Partner) |
| `PATCH /api/v1/partner/profile` | Update permitted non-verified profile fields (e.g., email/address); verified mobile remains immutable | Bearer JWT (Partner) |

- **Response (`200` on `GET`):**
  ```json
  {
    "partner": {
      "id": "uuid",
      "name": "Arjun Nair",
      "phone": "+91 9876543210",
      "email": "arjun@example.com",
      "accountStatus": "APPROVED",
      "dob": "15/06/1995",
      "address": "HSR Layout, Bangalore"
    },
    "vehicle": {
      "vehicleType": "SCOOTER",
      "registrationNumber": "KA01AB1234",
      "manufacturer": "TVS",
      "model": "Jupiter",
      "color": "Grey",
      "verificationStatus": "APPROVED"
    },
    "documents": {
      "DRIVING_LICENCE": { "status": "APPROVED", "expiryDate": "01/01/2030" },
      "PROFILE_PHOTO": { "status": "APPROVED" }
    },
    "bankAccount": {
      "bankName": "Federal Bank",
      "maskedAccountNumber": "•••••••• 1098",
      "ifscCode": "FDRL0001234",
      "verificationStatus": "VERIFIED"
    }
  }
  ```
- **Validation & Security:** Never return raw `accountNumber` or private document storage keys; return masked account numbers (`•••••••• XXXX`) and short-lived signed URLs only when explicitly requested.
- **Errors:** `401 UNAUTHORIZED`, `404 PARTNER_NOT_FOUND`.

---

### 2.3 Partner Onboarding & Admin Approval — `/api/v1/partner/onboarding`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `POST /api/v1/partner/onboarding/draft` | Save partial onboarding draft | Bearer JWT (Partner) |
| `POST /api/v1/partner/onboarding/documents` | Upload KYC/vehicle file (`multipart/form-data`: `slot`, `file`, max 5 MB, JPEG/PNG/PDF) | Bearer JWT (Partner) |
| `POST /api/v1/partner/onboarding/submit` | Submit personal, vehicle, driving licence, bank, and document slots (`UNDER_REVIEW`) | Bearer JWT (Partner) |
| `GET /api/v1/partner/onboarding/status` | Poll authoritative `accountStatus` and rejection reasons | Bearer JWT (Partner) |
| `GET /api/v1/partner/onboarding/rejections` | Fetch document/application rejection reasons | Bearer JWT (Partner) |
| `POST /api/v1/partner/onboarding/resubmit` | Resubmit corrected document slots | Bearer JWT (Partner) |
| `POST /api/v1/partner/onboarding/:partnerId/review` | Admin-only approval/rejection of partner KYC & documents | Bearer JWT (`ADMIN` role) |

- **Example (`POST /api/v1/partner/onboarding/submit`):**
  - Request: `{ "personalInfo": { ... }, "vehicleDetails": { ... }, "drivingLicence": { ... }, "bankDetails": { "accountHolderName": "...", "accountNumber": "...", "ifscCode": "...", "bankName": "..." }, "documentSlots": ["dlFront", "dlBack", "vehicleRc", "vehicleInsurance", "profilePhoto"] }`
  - Response (`200`): `{ "accountStatus": "UNDER_REVIEW", "updatedAt": "2026-12-22T10:00:00.000Z" }`
  - Validation: `zod` schema validating Indian PIN (`^\d{6}$`), IFSC (`^[A-Z]{4}0[A-Z0-9]{6}$`), 9–18 digit bank account, conditional RC/insurance for motorized vehicles.
  - Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `409 INVALID_STATUS_TRANSITION`, `413 FILE_TOO_LARGE`.

---

### 2.4 Partner Availability — `/api/v1/partner/availability`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `GET /api/v1/partner/availability` | Get current `isOnline` duty state | Bearer JWT (Partner) |
| `PATCH /api/v1/partner/availability` | Toggle online/offline duty status | Bearer JWT (`APPROVED` Partner only) |

- **Example (`PATCH /api/v1/partner/availability`):**
  - Request: `{ "isOnline": true }`
  - Response (`200`): `{ "isOnline": true, "updatedAt": "2026-12-22T10:05:00.000Z" }`
  - Validation & Authorization: Reject with `403 PARTNER_NOT_APPROVED` if `accountStatus !== 'APPROVED'`.
  - Errors: `401 UNAUTHORIZED`, `403 PARTNER_NOT_APPROVED`.

---

### 2.5 Deliveries & Lifecycle — `/api/v1/deliveries`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `GET /api/v1/deliveries/offers/pending` | Fetch pending delivery offer assigned to partner | Bearer JWT (`APPROVED` Partner) |
| `POST /api/v1/deliveries/offers/:offerId/accept` | Accept non-expired offer atomically | Bearer JWT (`APPROVED` Partner) |
| `POST /api/v1/deliveries/offers/:offerId/decline` | Decline pending offer | Bearer JWT (`APPROVED` Partner) |
| `GET /api/v1/deliveries/active` | Get currently active delivery assignment | Bearer JWT (Partner) |
| `GET /api/v1/deliveries/history` | List `COMPLETED` and `CANCELLED` deliveries (paginated) | Bearer JWT (Partner) |
| `POST /api/v1/deliveries/:orderId/stage` | Advance stage (`AT_RESTAURANT`, `PICKED_UP`, `EN_ROUTE_DROP`, `ARRIVED`) | Bearer JWT (Assigned Partner) |

- **Example (`POST /api/v1/deliveries/:orderId/stage`):**
  - Request: `{ "status": "PICKED_UP" }`
  - Response (`200`): `{ "orderId": "Z123456", "status": "PICKED_UP", "updatedAt": "2026-12-22T10:15:00.000Z" }`
  - Validation: Enforce valid state-machine transitions; verify caller owns `delivery_assignments.partner_id`.
  - Errors: `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 ORDER_NOT_FOUND`, `409 INVALID_STAGE_TRANSITION` / `410 OFFER_EXPIRED`.

---

### 2.6 Live GPS Location — `/api/v1/deliveries/location`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `POST /api/v1/deliveries/location` | Record partner GPS update for active assignment (or on-duty idle) | Bearer JWT (`APPROVED` Partner) |

- **Request:** `{ "orderId": "Z123456", "latitude": 12.9142, "longitude": 77.6478, "accuracyMeters": 12, "recordedAt": "2026-12-22T10:16:00.000Z" }`
- **Response (`200`):** `{ "accepted": true, "recordedAt": "2026-12-22T10:16:00.000Z" }`
- **Validation:** `latitude` in `[-90, 90]`, `longitude` in `[-180, 180]`, reject `(0, 0)`, enforce rate limit & monotonic timestamp sanity.
- **Errors:** `400 INVALID_COORDINATES`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `429 RATE_LIMITED`.

---

### 2.7 Delivery OTP Verification — `/api/v1/deliveries/verify-otp`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `POST /api/v1/deliveries/verify-otp` | Verify 4-digit customer delivery PIN and mark order `DELIVERED` | Bearer JWT (Assigned Partner) |

*(Note: Frontend `deliveryStore.ts` currently calls `POST /deliveries/:orderId/complete`; `/api/v1/deliveries/verify-otp` can accept `orderId` in body or alias `/api/v1/deliveries/:orderId/complete`.)*

- **Request:** `{ "orderId": "Z123456", "otp": "4821" }`
- **Response (`200`):** `{ "verified": true, "status": "DELIVERED", "payoutCredited": 62 }`
- **Validation & Security:** Compare against salted hash (`delivery_otp_hash`) on server; enforce max attempts and expiry; never echo OTP in error messages.
- **Errors:** `400 INVALID_OTP_FORMAT`, `401 INVALID_OTP`, `410 OTP_EXPIRED`, `429 MAX_ATTEMPTS_EXCEEDED`.

---

### 2.8 Earnings — `/api/v1/earnings`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `GET /api/v1/earnings?period=TODAY\|WEEK\|MONTH` | Fetch authoritative period total, completed count, previous-period comparison (if available), breakdown, daily chart points, and transactions | Bearer JWT (Partner) |

- **Response (`200`):** Matches `RemoteEarningsPayload` in `apps/delivery-app/utils/earningsHelpers.ts` (`totalEarnings`, `completedDeliveries`, `dateRangeLabel`, `previousPeriodDelta`, `breakdown`, `dailySeries`, `transactions`).
- **Validation:** `period` enum `TODAY | WEEK | MONTH`; server aggregates from `partner_earnings` ledger only.
- **Errors:** `400 INVALID_PERIOD`, `401 UNAUTHORIZED`.

---

### 2.9 Payouts — `/api/v1/payouts`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `GET /api/v1/payouts` | Fetch available balance, pending amount, last completed payout, payout history, and masked bank account | Bearer JWT (Partner) |

- **Response (`200`):** Matches `PayoutSummary` + `bankAccount` in `apps/delivery-app/utils/earningsHelpers.ts` (`PENDING | PROCESSING | PAID | FAILED` statuses).
- **Errors:** `401 UNAUTHORIZED`.

---

### 2.10 Support, Insurance & SOS — `/api/v1/partner/support`

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `POST /api/v1/partner/support/sos` | Trigger emergency SOS incident with active order & GPS coordinates | Bearer JWT (Partner) |
| `POST /api/v1/partner/support/tickets` | Submit partner help/issue ticket | Bearer JWT (Partner) |
| `GET /api/v1/partner/support/insurance` | Fetch active partner accident/health insurance policy summary | Bearer JWT (Partner) |

- **Example (`POST /api/v1/partner/support/sos`):**
  - Request: `{ "orderId": "Z123456", "latitude": 12.9142, "longitude": 77.6478, "note": "Road accident" }`
  - Response (`201`): `{ "incidentId": "uuid", "status": "DISPATCHED", "helplineNumber": "+91..." }`
- **Errors:** `401 UNAUTHORIZED`, `503 SOS_DISPATCH_UNCONFIGURED`.

---

## 3. Proposed PostgreSQL Entities (Delivery Partner Owned Only)

> **Constraint:** No tables or migrations are created in Task 06A. Customer/Restaurant tables are excluded.

1. **`partners`**: `id (UUID PK)`, `full_name`, `phone (UNIQUE)`, `email`, `dob`, `residential_address`, `city`, `state`, `pincode`, `account_status` (`REGISTERED | DOCUMENTS_PENDING | UNDER_REVIEW | APPROVED | REJECTED | SUSPENDED`), `is_online (BOOLEAN)`, `bank_name`, `bank_account_encrypted`, `bank_account_last4`, `bank_ifsc`, `bank_verification_status`, `created_at`, `updated_at`. Index: `(phone)`, `(account_status, is_online)`.
2. **`partner_sessions`**: `id (UUID PK)`, `partner_id (FK -> partners.id)`, `refresh_token_hash`, `expires_at`, `revoked_at`, `created_at`. Index: `(partner_id, revoked_at)`.
3. **`partner_vehicles`**: `id (UUID PK)`, `partner_id (FK -> partners.id UNIQUE)`, `vehicle_type`, `registration_number`, `manufacturer`, `model`, `color`, `verification_status`, `updated_at`.
4. **`partner_documents`**: `id (UUID PK)`, `partner_id (FK -> partners.id)`, `slot_key`, `storage_object_key`, `mime_type`, `size_bytes`, `status` (`NOT_UPLOADED | UPLOADED | UNDER_REVIEW | APPROVED | REJECTED`), `expiry_date`, `rejection_reason`, `reviewed_by_admin_id`, `reviewed_at`, `created_at`. Unique: `(partner_id, slot_key)`.
5. **`delivery_assignments`**: `id (UUID PK)`, `external_order_id (VARCHAR UNIQUE)`, `external_restaurant_id`, `partner_id (FK -> partners.id NULLABLE)`, `pickup_name`, `pickup_address`, `pickup_lat`, `pickup_lng`, `drop_address`, `drop_lat`, `drop_lng`, `payout_amount`, `status` (`OFFERED | EN_ROUTE_PICKUP | AT_RESTAURANT | PICKED_UP | EN_ROUTE_DROP | ARRIVED | DELIVERED | CANCELLED`), `offer_expires_at`, `delivery_otp_hash`, `delivery_otp_expires_at`, `assigned_at`, `completed_at`. Index: `(partner_id, status)`.
6. **`delivery_location_history`**: `id (BIGSERIAL PK)`, `assignment_id (FK -> delivery_assignments.id)`, `partner_id (FK -> partners.id)`, `latitude`, `longitude`, `accuracy_meters`, `recorded_at`. Index: `(assignment_id, recorded_at DESC)`.
7. **`delivery_events`**: `id (UUID PK)`, `assignment_id (FK -> delivery_assignments.id)`, `actor_type` (`PARTNER | SYSTEM | ADMIN`), `actor_id`, `event_type`, `metadata_json`, `created_at`. Index: `(assignment_id, created_at)`.
8. **`delivery_otp_attempts`**: `id (UUID PK)`, `assignment_id (FK -> delivery_assignments.id)`, `partner_id (FK -> partners.id)`, `succeeded (BOOLEAN)`, `attempted_at`. Index: `(assignment_id, attempted_at)`.
9. **`partner_earnings`**: `id (UUID PK)`, `partner_id (FK -> partners.id)`, `assignment_id (FK -> delivery_assignments.id UNIQUE)`, `base_pay`, `distance_pay`, `incentives`, `bonuses`, `adjustments`, `deductions`, `total_payable`, `payout_id (FK -> partner_payouts.id NULLABLE)`, `earned_at`. Index: `(partner_id, earned_at DESC)`.
10. **`partner_payouts`**: `id (UUID PK)`, `partner_id (FK -> partners.id)`, `amount`, `status` (`PENDING | PROCESSING | PAID | FAILED`), `utr_reference`, `initiated_at`, `settled_at`. Index: `(partner_id, initiated_at DESC)`.

---

## 4. Future Customer & Restaurant Integration Boundaries

- **Pending until integration details are provided:** Exact Customer/Restaurant cloud base URLs, authentication mechanism (mTLS/HMAC/API key), and webhook payload schemas are **not assumed** in this blueprint.
- **Inbound:** Delivery Partner Backend will expose an authenticated webhook/ingestion boundary to receive delivery-ready jobs keyed by `external_order_id` and `external_restaurant_id`, enforcing HMAC signature verification and idempotency keys so duplicate webhook deliveries do not create duplicate assignments.
- **Outbound:** A dedicated integration adapter will push delivery lifecycle updates (`ASSIGNED`, `PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`) and partner GPS updates back to the Customer/Restaurant cloud systems with exponential-backoff retries.
- **No Duplication:** Customer accounts, restaurant menus, checkout, and payment processing remain owned exclusively by the existing Customer and Restaurant cloud backends.

---

## 5. Security Requirements

- **Auth & Tokens:** Short-lived JWT access tokens + hashed revocable refresh tokens (`partner_sessions`); `JWT_SECRET` >= 32 chars in production (`apps/backend/src/config/env.ts`).
- **OTP Protection:** Server-generated CSPRNG 4-digit OTPs stored hashed with 120s TTL, 30s resend cooldown, and 5-attempt lockout.
- **Admin RBAC:** Only `ADMIN`-role callers can approve/reject onboarding or mark documents `APPROVED`.
- **Private KYC Storage:** Store documents in private object storage (`PRIVATE_STORAGE_*` env vars), never public buckets; validate MIME/5 MB server-side.
- **Sensitive Masking & Logging:** Encrypt bank account numbers at rest, return only `bank_account_last4` masked (`•••••••• XXXX`), and never log OTPs, tokens, or raw bank details.
- **Audit Logs:** Record all admin approvals, stage transitions, OTP attempts, and SOS triggers in `delivery_events` / audit tables.
