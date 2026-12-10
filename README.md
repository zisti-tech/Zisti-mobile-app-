# Zisti — Food Delivery Mobile Applications (Expo Go)

Cross-platform mobile applications for **Zisti** ("VERY TASTY!"), built with **React Native** and **Expo Go** for both **iOS** and **Android**.

---

## 📱 Applications in this Repository

| Application | Path | Port | Purpose |
| :--- | :--- | :--- | :--- |
| **Zisti Customer App** | `apps/customer-app` | `8081` | Food discovery, restaurant menus, cart, coupon discounts (`ZISTI50`), checkout, and live order tracking. |
| **Zisti Delivery Partner App** | `apps/delivery-app` | `8082` | Driver duty toggle (Online/Offline), incoming delivery offers (20s countdown), turn-by-turn navigation, 4-digit OTP delivery confirmation, and earnings breakdown. |
| **Shared Package** | `packages/shared` | — | Shared TypeScript interfaces, theme design tokens (Zisti Red `#E23744`), bill calculator, and mock data. |
| **Mock Gateway** | `packages/mock-backend` | `4000` | Lightweight zero-dependency HTTP/SSE testing server. |

---

## 🚀 Quick Start Guide (Testing with Expo Go)

### 1. Prerequisites
- **Node.js** v18+ installed on your computer.
- Install the **Expo Go** mobile app on your phone:
  - **iOS:** Download [Expo Go on App Store](https://apps.apple.com/app/expo-go/id982107779)
  - **Android:** Download [Expo Go on Google Play](https://play.google.com/store/apps/details?id=host.exp.exponent)
- Make sure your mobile phone and computer are connected to the same Wi-Fi network.

### 2. Install Dependencies
Run from the root directory:
```bash
npm install
```

### 3. Running the Customer Application
In a terminal window:
```bash
npm run start:customer
```
- Metro bundler will start on port `8081` and display a **QR Code**.
- **On iOS:** Open your iPhone Camera and scan the QR code to open in **Expo Go**.
- **On Android:** Open the **Expo Go** app and tap **"Scan QR code"**.

### 4. Running the Delivery Partner Application
In a second terminal window:
```bash
npm run start:delivery
```
- Metro bundler will start on port `8082` and display a second **QR Code**.
- Scan with Expo Go to test the Delivery Partner app side-by-side!

### 5. (Optional) Run the Local Mock Backend
```bash
npm run mock-server
```
Runs a lightweight local server on `http://localhost:4000` for API endpoints.

---

## 🎯 Testing the End-to-End Delivery Flow

1. **Customer App:**
   - Tap **"Continue as Guest"** or **"Sign Up"** on the Splash screen.
   - On the **Home** tab, tap **Spice Villa** restaurant.
   - Add **Chicken Biryani** (₹299) and **Garlic Naan** (₹49) to your cart.
   - Tap the bottom **"View Cart"** floating bar.
   - On the **Cart** screen, notice coupon **`ZISTI50`** applied (-₹150 discount).
   - Tap **"Proceed to Checkout"** ➔ Select UPI payment ➔ Tap **"Place Order • ₹233"**.
   - You are now on the **Live Order Tracking** screen with the interactive route map and order progress stepper!
   - Note the **Delivery Verification Code (OTP): `4821`**.
   - Tap **"Simulate Rider"** to watch the delivery bike move live along the route!

2. **Delivery Partner App:**
   - On the **Home (Duty Status)** screen, toggle to **"Go Online"**.
   - Tap **"Simulate New Delivery Offer ➔"** to trigger the 20-second offer modal.
   - Review payout (₹62 = ₹40 base + ₹22 incentive) and tap **"Accept (19s)"**.
   - On the **Active Route** screen, tap **"Start Navigation"** (launches Google/Apple Maps) or tap **"Complete / OTP"**.
   - Enter customer OTP: **`4821`** and tap **"Confirm Delivery"**.
   - Payout of **₹62** is immediately added to your **Earnings** tab!

---

## 🛠️ Tech Stack & Key Libraries

- **Framework:** React Native + Expo SDK 52 (Expo Go compatible)
- **Navigation:** Expo Router (typed file-based routing)
- **State Management:** Zustand
- **Map & Geolocation:** `react-native-maps` + `expo-location`
- **Icons:** `@expo/vector-icons` (Ionicons & MaterialIcons)
- **Design System:** Custom theme with Zisti Red (`#E23744`), FSSAI Veg/Non-Veg indicators, and elevation shadows.
