# ZISTI — PHASE 8B: ANDROID DEVICE TESTING REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`

---

## 1. Environment & Device Availability

- **Local Android Tooling Check:** `which adb && adb devices -l` -> `adb not found`.
- **Connected Android Physical Devices:** None connected to this workstation.
- **EAS Build Status (Phase 8):**
  - Historical Android `preview` APK builds from `2026-12-17`/`2026-12-18` exist on EAS for `customer-app` (`43cabec6-f96a-4db1-9089-df2631de2494`) and `delivery-app` (`b153b31a-f0c4-455a-9fae-629d9a127822`), but those predate Phase 3B–8 changes.
  - No new Phase 8 Android builds were created or installed on a physical device (`restaurant-app` also requires `eas init` for `extra.eas.projectId` first).

---

## 2. Android Physical Device Verification Matrix

| App & Workflow | Status | Notes / Blocker |
| :--- | :--- | :--- |
| **Customer App** (launch, login/session restore, browsing, cart/checkout, order history/tracking, Socket.IO + fallback refresh, logout) | `NOT TESTED` / `BLOCKED` | No connected Android device (`adb not found`), no Phase 8 build created yet, and no dedicated `CUSTOMER` test account. |
| **Restaurant App** (launch, login/session restore, dashboard, order list/refresh, order action UI, error handling) | `NOT TESTED` / `BLOCKED` | Missing `extra.eas.projectId` (`eas init`), no connected Android device, and no dedicated approved `PARTNER` test account. |
| **Delivery App** (launch, login/session restore, availability UI, delivery offers, active delivery restoration, pickup/delivery OTP input UI) | `NOT TESTED` / `BLOCKED` | No connected Android device, no Phase 8 build created yet, and no dedicated approved `RIDER` test account. |

---

## 3. Next Steps to Complete Android Physical Device Testing

1. Run `cd apps/restaurant-app && npx eas-cli init --account sujith22` to link an EAS project ID for Restaurant App.
2. Build `preview` APKs (`npx eas-cli build --platform android --profile preview`) for all 3 apps and install on a physical Android device.
3. Execute the test checklist using dedicated `CUSTOMER`, approved `PARTNER`, and approved `RIDER` test accounts without creating real production orders.
