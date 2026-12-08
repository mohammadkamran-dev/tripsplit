# TripSplit

TripSplit is a collaborative group trip planner with multi-stop routes, real-time Firestore synchronization, and deterministic minor-unit expense settlement.

## Overview

Group trips break down when people join midway, leave early, or log expenses out of order. TripSplit solves this by combining a live multi-stop itinerary with a date-aware expense ledger and minimum-cash-flow debt simplification.

## Core Features

- **Deterministic Money Engine (`src/lib/money.ts`)**: All calculations run in integer minor units (paise/cents) with exact remainder allocation (`splitEqual`), exact-sum validation (`splitExact`), date-gated eligibility (`eligibleParticipants`), zero-sum balance checks (`computeBalances`), and greedy minimum-transfer debt simplification (`simplifyDebts`).
- **Real-Time Collaboration**: Powered by Firebase Firestore `onSnapshot` listeners across trips, members, stops, expenses, settlement toggles, and activity logs.
- **Role-Based Access Control**: Google Sign-In + Anonymous Guest login, 6-character join codes (`/join/:code`), creator-admin permissions, leave/reactivate controls, and read-only locking when a trip is closed.
- **Transactional Route Planning**: Gapped-order stops (`1000`, `2000`, midpoint inserts, automatic renormalization), drag-and-drop plus mobile `▲▼` reordering inside Firestore transactions, and per-leg travel modes (`car_cab`, `bus`, `train`, `flight`, `bike`, `walking`) inherited automatically on insert/delete.
- **Close Trip & Analytics Summary**: Live standing view and locked final summary with Recharts visualizations (category donut, day-wise spending, paid vs consumed bars), settlement checklist, and shareable summary text.

## Extra Features

- **Live Activity Feed**: Appends human-readable actions (`"Riya added Dinner ₹2,400"`).
- **CSV Export**: Exports expenses, member balances, and settlement transfers cleanly.
- **Gemini AI Stop Suggestions**: Server-side `/api/gemini/stop-suggestions` endpoint powered by `@google/genai` (`gemini-4-hydrogen`) for travel timing, places, and local food (with graceful fallback on errors or quota limits).
- **Interactive Route Map**: Leaflet + OpenStreetMap polyline and stop markers that hide gracefully if tiles are unreachable.
- **Dark Mode & UPI Deep Links**: Tailwind v4 light/dark toggle plus `upi://pay` links on INR settlement lines when recipient UPI IDs are configured.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide React, Leaflet
- **Backend / AI Proxy**: Express (`server.ts`), `@google/genai`
- **Database & Auth**: Firebase Firestore & Firebase Authentication
- **Testing**: Vitest (`src/lib/money.test.ts`, `src/lib/routeUtils.test.ts`)

## How Late-Joiner & Settlement Logic Work

### Eligibility Gate
A member is eligible for an expense at timestamp `expenseDate` if and only if:
```
joinedAt <= expenseDate AND (leftAt == null OR expenseDate < leftAt)
```
Ineligible members appear greyed out as **Joined later** or **Left earlier** in the expense sheet. Only an Admin can explicitly override and include them (recorded in `adminIncluded[]`).

### Rajasthan Trip Demo Example
- **Members**: Aman (Admin), Riya, Karan from Day 1; Neha joins Day 4.
- **Expenses**:
  - **Jaipur hotel** `₹9,000` (Day 1, fixed cost, paid by Aman, split equally among Aman/Riya/Karan -> `₹3,000` each; Neha `₹0`)
  - **Dinner** `₹2,400` (Day 2, paid by Riya, split equally among Aman/Riya/Karan -> `₹800` each; Neha `₹0`)
  - **Scooter rental** `₹1,200` (Day 4, paid by Karan, split equally among all 4 -> `₹300` each)
- **Net Balances**:
  - Aman: Paid `₹9,000` − Consumed `₹4,100` = **`+₹4,900`**
  - Riya: Paid `₹2,400` − Consumed `₹4,100` = **`-₹1,700`**
  - Karan: Paid `₹1,200` − Consumed `₹4,100` = **`-₹2,900`**
  - Neha: Paid `₹0` − Consumed `₹300` = **`-₹300`**
- **Simplified Settlement (3 payments)**:
  1. Karan pays Aman `₹2,900`
  2. Riya pays Aman `₹1,700`
  3. Neha pays Aman `₹300`

## Setup & Environment Variables

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and configure any optional overrides:
   - `GEMINI_API_KEY`: Server-side key for AI stop suggestions (`/api/gemini/stop-suggestions`).
   - `APP_URL`: Hosted application URL.
   - `VITE_FIREBASE_*`: Optional client overrides (defaults to `firebase-applet-config.json`).
3. Run unit tests:
   ```bash
   npm test
   ```
4. Start the development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
5. Build and run in production:
   ```bash
   npm run build
   npm start
   ```

## Screenshots

- **Home & Join Flow**: Trip cards, `Load demo trip` button, `New Trip` modal, and 6-character `Join with code` card.
- **Route Timeline**: Vertical itinerary (`Delhi → Jaipur → Ajmer → Pushkar → Udaipur`), inherited leg mode icons, Leaflet map, and AI stop tips.
- **Fast Expense Sheet**: Numeric-focused bottom sheet with payer chips, date-recomputed participant eligibility, and equal/exact split preview.
- **Summary & Settlement**: Donut, day-wise, and paid-vs-consumed Recharts visualizations paired with minimum-payment settlement toggles and UPI/CSV actions.
