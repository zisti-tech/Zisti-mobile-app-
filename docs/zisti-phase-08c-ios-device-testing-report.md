# ZISTI — PHASE 8C: iOS DEVICE TESTING REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`

---

## 1. Environment & Device Availability

- **Connected iOS Physical Devices:** `xcrun devicectl list devices` -> `No devices found.`
- **Apple Signing & Build Status:**
  - No iOS EAS builds have been created (`eas build:list` shows only Android builds for `customer-app` and `delivery-app`).
  - Apple Developer signing credentials / provisioning profiles were not verified or provisioned on a connected iPhone.
  - `apps/restaurant-app` also lacks `extra.eas.projectId` (`eas init` required).

---

## 2. iOS Physical Device Verification Matrix

| Verification Item | Status | Notes / Blocker |
| :--- | :--- | :--- |
| App installation and launch (`customer-app`, `restaurant-app`, `delivery-app`) | `NOT TESTED` / `BLOCKED` | No physical iPhone connected (`No devices found.`) and no iOS build/signing credentials provisioned. |
| Safe areas and screen layouts | `NOT TESTED` / `BLOCKED` | Blocked on physical iOS build/device. |
| Authentication and `expo-secure-store` | `NOT TESTED` / `BLOCKED` | Blocked on physical iOS build/device + dedicated test accounts. |
| Navigation, API connectivity, Socket.IO connectivity | `NOT TESTED` / `BLOCKED` | Blocked on physical iOS build/device + dedicated test accounts. |
| Background/foreground recovery, touch interactions, keyboard behaviour | `NOT TESTED` / `BLOCKED` | Blocked on physical iOS build/device. |

---

## 3. Next Steps to Complete iOS Physical Device Testing

1. Link `apps/restaurant-app` with `eas init --account sujith22`.
2. Ensure Apple Developer credentials / provisioning profiles are configured for `com.zisti.customer`, `com.zisti.restaurant`, and `com.zisti.delivery`.
3. Create internal iOS `development` or `preview` builds (`npx eas-cli build --platform ios --profile preview`), install on a physical iPhone, and run the full iOS checklist.
