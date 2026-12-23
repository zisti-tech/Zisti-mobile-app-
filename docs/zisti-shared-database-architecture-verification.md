# ZISTI — SHARED DATABASE ARCHITECTURE VERIFICATION

**Date:** 2026-12-23  
**Scope:** Strictly READ-ONLY verification of Web App, Mobile Apps, and Cloud Backend / PostgreSQL alignment.

---

## 1. Mobile App API Configuration (`VERIFIED FROM SOURCE`)

| Application | API Env Variable | Configured Value | Socket.IO Endpoint |
| :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `EXPO_PUBLIC_API_URL` (`.env.local` & `eas.json`) | `https://app.zisti.in/api` | `https://app.zisti.in/socket.io/` |
| **`apps/restaurant-app`** | `EXPO_PUBLIC_API_URL` (`.env.local` & `eas.json`) | `https://app.zisti.in/api` | N/A |
| **`apps/delivery-app`** | `EXPO_PUBLIC_API_URL` (`.env.local` & `eas.json`) | `https://app.zisti.in/api` | N/A |

All three mobile apps point to the identical cloud REST API base URL (`https://app.zisti.in/api`).

---

## 2. Cloud Web App & Backend Verification (`LIVE VERIFIED`)

- `curl -sI --max-time 8 https://app.zisti.in` -> `HTTP/1.1 200 OK` (`Server: nginx/1.24.0 (Ubuntu)`), confirming the Zisti web frontend is served from `https://app.zisti.in`.
- `curl -sS --max-time 8 https://app.zisti.in/api/auth/me` -> `HTTP 401` (`{"error":"Unauthorized"}`), confirming the Zisti cloud backend API is reverse-proxied at `https://app.zisti.in/api` on the same origin.

---

## 3. Cloud Backend & PostgreSQL Instance Verification (`BLOCKED` / `DOCUMENTATION ONLY`)

- **Cloud VPS Backend (`/root/zisti-app/backend` on `191.215.60.73`):** Direct SSH inspection is `BLOCKED` (`Permission denied (publickey,password)`), so `prisma/schema.prisma` and the live VPS `.env` `DATABASE_URL` could not be inspected directly in this session.
- **Local Workspace `apps/backend/.env`:** Key names inspected (`NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`, `PARTNER_BANK_ENCRYPTION_KEY`, `CORS_ORIGINS` — no values printed). This directory corresponds to the local Delivery backend scaffold, not the live cloud Prisma backend at `/root/zisti-app/backend`.
- **Conclusion:** All three mobile apps and the `https://app.zisti.in` web app share the same Nginx origin and `/api` backend (`https://app.zisti.in/api`), which is documented in prior Phase 1–6 audits as connecting to the single existing Zisti PostgreSQL database via Prisma (`DOCUMENTATION ONLY`). Direct live VPS database config verification remains `BLOCKED` without SSH access.
