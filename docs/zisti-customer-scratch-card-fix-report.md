# ZISTI CUSTOMER APP — SCRATCH & WIN FUNCTIONALITY FIX REPORT

**Date:** 2026-12-25  
**Scope:** `apps/customer-app` only (Restaurant Partner, Delivery Partner, and Smart QR untouched).

---

## 1. Exact Root Causes Identified

1. **Cloud `/scratch/current` Payload Mismatch (`scratchService.ts`):**
   - Live `GET https://app.zisti.in/api/scratch/current` (`HTTP 200`) returns `{"eligibleOrderCount": 0, "cycleIndex": 0, "reward": null}` rather than `{ card, cards, rewardCodes }`.
   - `scratchService.fetchCurrent()` previously ignored `eligibleOrderCount`, `cycleIndex`, and `reward`, returning `cards: []` and leaving `currentCard` `undefined` for all signed-in cloud customers.
2. **Android Touch Gesture Capture & Coordinate Drift (`ScratchPuzzleCard.tsx`):**
   - `PanResponder` lacked `onStartShouldSetPanResponderCapture`, `onMoveShouldSetPanResponderCapture`, and `onPanResponderTerminationRequest: () => false`, allowing the parent `ScrollView` on Android to steal vertical/diagonal scratch drags.
   - `locationX`/`locationY` on Android can shift relative to child views; `measureInWindow` + `pageX`/`pageY` coordinates were not tracked.
3. **Permanent Foil Erasure on Claim Failure (`ScratchPuzzleCard.tsx`):**
   - `finishScratchReveal()` permanently set `completedScratchRef.current = true` and hid the foil even if `onScratch(card.id)` (`POST /api/scratch/claim`) failed due to a network error or backend rejection, preventing retries.
4. **Guest & Missing `currentCard` Handling (`rewards.tsx`, `rewardsStore.ts`):**
   - Guest users on `rewards.tsx` fell through to a fake local `cust-101` card and could trigger unauthorized `claimCloudScratchCard` calls.
   - `rewardsStore.getCurrentCard()` fell back to `SEEDED_CUSTOMER` (`cust-101`) even when `getCustomerApiUrl()` was configured in production.

---

## 2. Files Modified

- `apps/customer-app/services/scratchService.ts`
- `apps/customer-app/store/rewardsStore.ts`
- `apps/customer-app/components/ScratchPuzzleCard.tsx`
- `apps/customer-app/app/rewards.tsx`

---

## 3. UI, Gesture & State Fixes Applied

- **Cloud Adapter (`scratchService.ts`):** Added mapping for `{ eligibleOrderCount, cycleIndex, reward }` into `ScratchCard` (`LOCKED` / `READY_TO_SCRATCH` / `AVAILABLE` / `REDEEMED`) and `RewardCodeRecord`, while preserving `{ card, cards, rewardCodes }` compatibility.
- **Gesture & Foil Rollback (`ScratchPuzzleCard.tsx`):** Added PanResponder capture + termination lock (`onPanResponderTerminationRequest: () => false`), `measureInWindow` coordinate calculation (`pageX - origin.x`, `pageY - origin.y`), and `resetFoilState()` rollback when `onScratch(card.id)` returns `false` or rejects.
- **State & Guest Safety (`rewardsStore.ts`, `rewards.tsx`):** Added `try/catch` lock cleanup in `loadCloudScratchState` and `claimCloudScratchCard`, removed production `SEEDED_CUSTOMER` fallback in `getCurrentCard`, added a dedicated Guest sign-in card on `rewards.tsx`, and guarded `!currentCard` cleanly.

---

## 4. Backend Integration Findings

- `GET https://app.zisti.in/api/scratch/current` is **LIVE** (`200`, returns `{ eligibleOrderCount, cycleIndex, reward }`).
- Reward eligibility and `POST /api/scratch/claim` remain server-authoritative (duplicate claim locks in `rewardsStore.ts` + server validation; no client-side reward fabrication in production).
- Live scratching of a `READY_TO_SCRATCH` card (`eligibleOrderCount >= 4`) on the cloud backend remains **BLOCKED** without 4 qualifying delivered orders on a test customer account.

---

## 5. Tests Executed & Actual Results

| Check | Type | Result |
| :--- | :--- | :--- |
| `npx tsc -p apps/customer-app/tsconfig.json --noEmit` | Source TypeScript | **PASSED** (`exit 0`, 0 errors) |
| `run_customer_3b4_tests.cjs` | Mocked Integration | **PASSED** (`exit 0`) |
| `run_customer_guest_fix_tests.cjs` | Source / Regression | **PASSED** (`exit 0`) |
| `run_customer_scratch_fix_tests.cjs` | Compiled Service + Source UI | **PASSED** (`exit 0`) |
| `EXPO_PUBLIC_API_URL=https://app.zisti.in/api npx expo export --platform android` | Release Android Hermes Bundle | **PASSED** (`exit 0`) |
| Live `GET https://app.zisti.in/api/scratch/current` | Live Cloud API (`200`) | **PASSED** (`{"eligibleOrderCount":0,"cycleIndex":0,"reward":null}`) |

---

## 6. Preview APK Requirement

**Yes — a new Customer App preview APK is required** for testers to receive the Scratch & Win fix, Update Password in Settings, login UI fix, and dual authentication updates on Android devices. (No EAS build was started in this task.)
