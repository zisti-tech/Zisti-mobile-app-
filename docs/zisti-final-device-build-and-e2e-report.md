# ZISTI — FINAL DEVICE BUILD & LIVE E2E VERIFICATION REPORT

**Date:** 2026-12-23  
**Cloud Backend:** `https://app.zisti.in/api`  
**Safety Compliance:** Smart QR / Scanner QR was completely untouched. No production backend/database modifications were made.

---

## 1. Three Separate Android Preview APKs (`PASS` — Built & Saved)

Delivery Partner (`com.zisti.delivery`), Restaurant Partner (`com.zisti.restaurant`), and Customer (`com.zisti.customer`) have separate package IDs, separate EAS projects, and require separate preview APKs.

| App | EAS Build ID | Finished At | Local File Paths (`~/Downloads` & `~/Desktop`) | Build Logs URL |
| :--- | :--- | :--- | :--- | :--- |
| **Customer App** (`com.zisti.customer`) | `4a56a65c-ce04-4f37-b107-7b70a86478a7` | `12/23/2026, 7:06:08 PM` | `/Users/sujithd.n/Downloads/zisti-customer.apk` & `/Users/sujithd.n/Desktop/zisti-customer.apk` | `https://expo.dev/accounts/sujith22s-team/projects/zisti-customer/builds/4a56a65c-ce04-4f37-b107-7b70a86478a7` |
| **Restaurant Partner App** (`com.zisti.restaurant`) | `47a4d8b8-7ad0-46b3-a1f4-3f789d87cc05` | `12/23/2026, 5:31:38 PM` | `/Users/sujithd.n/Downloads/zisti-restaurant.apk` & `/Users/sujithd.n/Desktop/zisti-restaurant.apk` | `https://expo.dev/accounts/sujith22s-team/projects/zisti-restaurant/builds/47a4d8b8-7ad0-46b3-a1f4-3f789d87cc05` |
| **Delivery Partner App** (`com.zisti.delivery`) | `f346bbfd-ac1f-417f-a193-fafb524e2373` | `12/23/2026, 7:07:49 PM` | `/Users/sujithd.n/Downloads/zisti-delivery.apk` & `/Users/sujithd.n/Desktop/zisti-delivery.apk` | `https://expo.dev/accounts/sujith22s-team/projects/zisti-delivery/builds/f346bbfd-ac1f-417f-a193-fafb524e2373` |

*(Customer APK includes the `AppSidebar.tsx` `.status` crash fix and direct registration without OTP blocking; Delivery APK includes the fixed `passwordBox` height in `login.tsx`; Restaurant APK had no code changes after `47a4d8b8`.)*

---

## 2. Live Cloud API & Cross-Platform Customer Auth Results (`PASS`)

Executed directly against `https://app.zisti.in/api` using a dedicated timestamped test customer (`qa.customer.1798032458822@example.com`, ID `bd4f6775-a3ba-4bba-8250-270916e12f4e`):

| Test Case | Endpoint & Action | HTTP Status | Result |
| :--- | :--- | :--- | :--- |
| Customer Registration | `POST /api/auth/register` (`{ name, email, phone, password }`) | `201` (`token` + `role: CUSTOMER`) | `PASS` |
| Email + Password Login | `POST /api/auth/login` (`{ identifier: email, password }`) | `200` (same user `id`) | `PASS` |
| Phone + Password Login | `POST /api/auth/login` (`{ identifier: phone, password }`) | `200` | `PASS` |
| Invalid Password Rejection | `POST /api/auth/login` (wrong password) | `401` | `PASS` |
| Authenticated Profile (`/auth/me`) | `GET /api/auth/me` (Bearer JWT) | `200` (`role: CUSTOMER`) | `PASS` |
| Customer Profile (`/users/profile`) | `GET /api/users/profile` (Bearer JWT) | `200` | `PASS` |
| Role Isolation (Partner Route) | `GET /api/restaurants/my-orders` with `CUSTOMER` JWT | `403` | `PASS` |
| Role Isolation (Rider Route) | `GET /api/riders/orders` with `CUSTOMER` JWT | `403` | `PASS` |
| Live Restaurant Catalogue | `GET /api/restaurants` & `GET /api/restaurants/:id` | `200` (`6` restaurants) | `PASS` |

---

## 3. Isolated Browser Verification (`PASS` for Web Load, `BLOCKED` for Interactive Clicks)

- **Environment:** Isolated headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless=new --user-data-dir=.../chrome-qa-profile`).
- **Evidence:** Screenshot saved at `/Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/web_home_qa.png` (`413 KB`) showing `https://app.zisti.in` loaded with live dishes, location modal, and `Sign In`.
- **Interactive Playwright / DevTools Flows:** `BLOCKED` (`playwright` npm package is not installed locally and Chrome remote debugging `DevToolsActivePort` is not active).

---

## 4. Portal & Device Testing Matrix

| Portal | Build / API | Live Auth & E2E | Physical Android Device / Emulator |
| :--- | :--- | :--- | :--- |
| **Customer App** | `PASS` (`4a56a65c`) | `PASS` (API `201`/`200`/`403`) | `BLOCKED` (`adb` & `emulator` not installed on MacBook; install `zisti-customer.apk` on phone to verify) |
| **Restaurant Partner App** | `PASS` (`47a4d8b8`) | `BLOCKED` (No approved `PARTNER` credentials) | `BLOCKED` (`adb` & `emulator` not installed) |
| **Delivery Partner App** | `PASS` (`f346bbfd`) | `BLOCKED` (No approved `RIDER` credentials) | `BLOCKED` (`adb` & `emulator` not installed) |
| **Admin / Super Admin Portal** | `PASS` (Web bundle `200`) | `BLOCKED` (No `ADMIN`/`SUPER_ADMIN` credentials; no interactive Playwright) | N/A |

---

## 5. Remaining Blockers

1. **Android Device / Emulator Verification:** `adb` and `emulator` are not installed on this MacBook (Android SDK missing). Install the three updated APKs on an Android phone from `~/Downloads` or `~/Desktop` to verify on-device UI.
2. **Role-Specific Test Credentials:** Approved `PARTNER`, `RIDER`, `ADMIN`, and `SUPER_ADMIN` test accounts are needed for live Partner/Delivery/Admin E2E verification.
3. **Cloud Backend SSH / Source Access (`/root/zisti-app/backend`):** Needed for `READY_FOR_PICKUP`, `pickupOtp`, password-change/reset endpoints, and isolated staging load tests.
