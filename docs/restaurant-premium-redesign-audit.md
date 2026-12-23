# Zisti Restaurant App — Phase 0 Codebase Inspection & Design Audit

**Workspace:** `apps/restaurant-app`  
**Platform:** Native Expo / React Native (`expo ~58.0.25`, `react 19.3.0`, `react-native 0.88.1`, `expo-router ~58.0.31`, `zustand ^5.0.3`)  
**Targets:** iOS (`com.zisti.restaurant`) & Android (`com.zisti.restaurant`)

---

## 1. Architecture Overview
- **Navigation:** `expo-router` stack (`apps/restaurant-app/app/_layout.tsx`) hosting a 4-tab bottom navigator (`app/(tabs)/_layout.tsx`: `Dashboard`, `Orders`, `Menu`, `More`) plus 6 standalone stack routes (`login`, `availability`, `analytics`, `payouts`, `reviews`, `settings`) and a slide-out modal drawer (`components/RestaurantSidebar.tsx`).
- **State Management:** Single Zustand store in `apps/restaurant-app/store/restaurantStore.ts` (`useRestaurantStore`) managing `isAuthenticated`, `partner`, `orders`, `menu`, `payouts`, `reviews`, `analytics`, and `baselineCompletedOrders`.
- **Shared Package Dependency:** Imports `COLORS`, `formatINR`, TypeScript types (`MenuItem`, `RestaurantPartnerOrder`, `RestaurantPartnerProfile`, `RestaurantAnalyticsSummary`, `RestaurantPayoutRecord`, `RestaurantReviewRecord`), and initial state fixtures (`MOCK_RESTAURANT_*`) from `@zisti/shared`.
- **Backend & Service Layer:** Currently there is **no `services/` directory or HTTP API client** inside `apps/restaurant-app` (all store mutations run synchronously in-memory in `store/restaurantStore.ts`). As a result, when connecting to the hosted Restaurant backend in later phases, service boundaries must preserve all existing store action contracts (`acceptOrder`, `rejectOrder`, `advanceOrderStage`, `toggleOnline`, `toggleDishAvailability`, `addDish`, `updateDish`, `updatePartnerSettings`, `replyToReview`).

---

## 2. Existing Screens & Functionality Inventory

| Screen / Route | File Path | Existing Functionality |
|---|---|---|
| **Tab Layout** | `apps/restaurant-app/app/(tabs)/_layout.tsx` | 4 tabs (`Dashboard`, `Orders`, `Menu`, `More`) with live `INCOMING` order badge count on `Orders`. |
| **Home Dashboard** | `apps/restaurant-app/app/(tabs)/index.tsx` | `RestaurantHeader`, offline warning banner with `Go Online` CTA, Today's revenue chip, 4-card KPI grid (`Total Orders`, `Completed`, `Preparing`, `Cancelled`), `Incoming Orders` list with payment type, countdown label, items (`VegBadge`), `Accept`/`Reject` actions, and active preparing orders list. |
| **Order Management** | `apps/restaurant-app/app/(tabs)/orders.tsx` | 5 stage filter pills (`Incoming`, `Preparing`, `Ready`, `Completed`, `Cancelled`) with counts, order cards (customer name, placed time, amount, payment type, drop area, rider name, itemized `VegBadge` list, rejection reason), and stage transition buttons (`Accept Order`, `Reject`, `Mark Ready for Pickup`, `Handed Over to Rider (Complete)`). |
| **Menu Management** | `apps/restaurant-app/app/(tabs)/menu.tsx` | Item count header, `Add Item` button, search input, `Veg Only` toggle, dish cards with photo, `VegBadge`, category, `formatINR` price, availability `Switch`, and Add/Edit modal (`name`, `price`, `category`, `description`, `isVeg`, `isAvailable`). |
| **More / Operations Hub** | `apps/restaurant-app/app/(tabs)/more.tsx` | Red summary banner (`Today's Sales`, `Outlet Rating`, `Prep Time`) + 5 navigation rows to `Availability`, `Analytics`, `Payouts`, `Reviews`, `Settings`. |
| **Partner Login** | `apps/restaurant-app/app/login.tsx` | Branded header (`Zisti / RESTAURANT PARTNER`) + `Restaurant ID` and `Registered Phone` inputs calling `loginPartner` and navigating to `/(tabs)`. |
| **Availability & Kitchen Hours** | `apps/restaurant-app/app/availability.tsx` | Online/Offline switch, Kitchen Rush Mode (`+10 mins`) switch, Standard Prep Time chips (`15`, `20`, `25`, `35`, `45` mins), Opening/Closing hours & service days display. |
| **Analytics & Revenue** | `apps/restaurant-app/app/analytics.tsx` | 4-card revenue grid (`Today`, `This Week`, `This Month`, `Avg Order`), Peak Hours vertical bar chart, Kitchen Performance (`Acceptance Rate`, `Avg Prep Time`), and `Top Selling Dishes` list. |
| **Payouts & Settlements** | `apps/restaurant-app/app/payouts.tsx` | Green upcoming net settlement hero card, linked bank summary (`HDFC Bank •••• 4821`), and settlement history cards (`SETTLED`/`PENDING`, gross sales, 15% platform fee, net payout, UTR). |
| **Customer Reviews** | `apps/restaurant-app/app/reviews.tsx` | Yellow rating summary banner + review cards showing customer name, order ID, timestamp, star pill, ordered items, existing reply, or inline reply `TextInput` + `Reply` button. |
| **Restaurant Settings** | `apps/restaurant-app/app/settings.tsx` | Outlet details card (`name`, `id`, `ownerName`, `phone`), Order Alerts & Automation switches (`soundAlertsEnabled`, `autoAcceptOrders`), and `Switch Outlet / Sign Out` confirmation alert. |

---

## 3. Reusable Components Inventory
- `apps/restaurant-app/components/RestaurantHeader.tsx` — Top app bar with hamburger drawer trigger, outlet avatar, `Zisti` italic badge, subtitle/ID+area, and interactive `Online`/`Offline` pill.
- `apps/restaurant-app/components/RestaurantSidebar.tsx` — Animated slide-in modal drawer with outlet summary card and 8 navigation entries (including live `INCOMING` count badge).
- `apps/restaurant-app/components/VegBadge.tsx` — Standard Indian FSSAI-style square Veg/Non-Veg dot indicator (`COLORS.vegGreen` / `COLORS.nonVegRed`).

---

## 4. Current Design & UX Inconsistencies (Premium Hybrid Gaps)
1. **Color & Surface System Fragmentation:**
   - Screens mix `#F8F9FA`, `#F9FAFB`, `#EFF6FF`, `#ECFDF5`, `#FFFBEB`, `#FEF2F2`, and hardcoded `#16A34A` / `#DC2626` / `#B45309` instead of a unified **Premium Hybrid** token set (`#F7F5F1` warm off-white background, `#FFFFFF` elevated surfaces, `#171717` primary text, `#777777` secondary text, `#E83B45` brand accent, `#15966A` success, `#E59A24` warning, `#D9363E` error).
2. **Flat Visual Hierarchy on Dashboard & Analytics:**
   - `app/(tabs)/index.tsx` renders 4 equal-weight pastel KPI boxes (`Total`, `Completed`, `Preparing`, `Cancelled`) with no clear hero focal point for Today's Revenue or urgent incoming/preparing orders.
   - `app/analytics.tsx` lacks date-range filter pills and uses a static `48%` 2x2 grid + basic bar chart with no empty/loading states.
3. **Kitchen & Order Workflow Friction:**
   - `orders.tsx` and `index.tsx` duplicate order card markup and reject confirmation logic; there is no dedicated high-visibility kitchen queue / urgent-order treatment or preparation timer emphasis.
   - `menu.tsx` lacks category filter chips, photo upload/picker preview polish, consistent card image framing, and empty-search state polish.
4. **Missing Reusable UI Primitives:**
   - No shared design-system components for `Button`, `Card`, `StatusBadge`, `SearchBar`, `Input`, `EmptyState`, `LoadingSkeleton`, `ErrorBanner`, or `BottomSheet`.
5. **Authentication & Production Polish:**
   - `store/restaurantStore.ts` starts with `isAuthenticated: true` and `login.tsx` pre-fills `RST123` / `Open Spice Villa Dashboard`; `payouts.tsx` hardcodes `HDFC Bank •••• 4821` in UI JSX rather than reading from outlet/payout data.
   - `package.json` includes `expo-router` & `@expo/vector-icons` without `expo-secure-store` or a `services/` boundary for connecting to the hosted Restaurant backend.

---

## 5. Backend & API Preservation Dependencies
- All existing store actions and data contracts (`RestaurantPartnerProfile`, `RestaurantPartnerOrder`, `RestaurantOrderStage`: `INCOMING` → `PREPARING` → `READY_FOR_PICKUP` → `COMPLETED` / `CANCELLED`, `MenuItem`, `RestaurantAnalyticsSummary`, `RestaurantPayoutRecord`, `RestaurantReviewRecord`) must remain intact.
- Confirmations (e.g., `Alert.alert` on order rejection and sign-out) and validation (dish name & positive ₹ price in `menu.tsx`) must be preserved.
- No database schemas or backend endpoints will be altered.

---

## 6. Recommended Implementation Sequence
1. **Phase 1 — Design System & App Shell:** Create `theme/tokens.ts` (`#F7F5F1`, `#FFFFFF`, `#171717`, `#777777`, `#E83B45`, `#15966A`, `#E59A24`, `#D9363E`) and reusable mobile UI primitives (`Card`, `StatusBadge`, `PrimaryButton`, `SearchBar`, `EmptyState`, `SectionHeader`), and refine `RestaurantHeader`, `RestaurantSidebar`, and `(tabs)/_layout.tsx`.
2. **Phase 2 — Home Dashboard & Order Management:** Upgrade `(tabs)/index.tsx` (hero revenue + status card, weighted KPI hierarchy, urgent incoming order cards) and `(tabs)/orders.tsx` (shared `OrderCard` component, clean stage tabs, clear items/timers/actions).
3. **Phase 3 — Kitchen & Menu Management:** Enhance kitchen queue clarity, urgent prep timers, and upgrade `(tabs)/menu.tsx` (category pills, consistent food photography framing, veg/non-veg filter, polished Add/Edit modal).
4. **Phase 4 — Analytics, Payouts & Settlements:** Upgrade `analytics.tsx` (date filter pills, refined bar chart, top dishes, kitchen metrics) and `payouts.tsx` (premium settlement hero card, itemized breakdown, clean empty states).
5. **Phase 5 — Reviews, Profile & Settings:** Upgrade `reviews.tsx`, `availability.tsx`, `settings.tsx`, `(tabs)/more.tsx`, and `login.tsx` with grouped settings cards and consistent typography.
6. **Phase 6 — Motion & Micro-interactions:** Add restrained press feedback, smooth tab/card transitions, and pull-to-refresh polish without delaying kitchen actions.
7. **Phase 7 — QA & Final Report:** Run TypeScript checks, verify all flows/states, and publish `docs/restaurant-premium-redesign-final-report.md`.
