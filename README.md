# RideSync

**One Search. Every Ride. Best Price.**

RideSync is a full-stack multi-platform ride comparison, booking, and live tracking web application uniting **Uber**, **Ola**, **Rapido**, and **Namma Yatri** on a single page, with Bengaluru as the default demo city.

---

## Key Features
- **Multi-Platform Fare Comparison**: Parallel provider adapters (`UberAdapter`, `OlaAdapter`, `RapidoAdapter`, `NammaYatriAdapter`) with timeout protection, caching, graceful failure handling, card + table views, sorting, filters, transparent fare breakdown, carbon estimates, savings vs equivalent rides, and historical fare trend charts.
- **Interactive Maps & Multi-Stop Routing**: Leaflet + OpenStreetMap with draggable pickup/drop pins, current browser geolocation, address autocomplete, reverse geocoding, multi-stop routing, alternative routes, and simulated nearby vehicles.
- **Smart Recommendations**: Transparent weighted scoring algorithm highlighting *Cheapest Ride*, *Fastest Pickup*, *Best Value*, *Eco-Friendly*, and *Lowest Surge*.
- **All Authentication & Guest Booking Flows**: Email/Password login, Phone Number + OTP passwordless login, Gmail / Google Sign-In (Demo mode out-of-the-box + live Google OAuth when `GOOGLE_CLIENT_ID` is configured), Password Reset, Email/Phone verification, and Instant Guest Booking directly from checkout without prior sign-in.
- **Complete Booking, Payments & Live Tracking**: Coupons, Razorpay test-mode / UPI / Card / NetBanking / Wallet / Cash flows, Socket.IO real-time tracking, 4-digit ride OTP, shareable trip links, star ratings, safety report & block, and downloadable PDF invoices.
- **Three Role Dashboards**:
  - **Passenger Dashboard**: Saved places, favourite routes, price drop alerts, emergency contacts, wallet, privacy controls.
  - **RideSync Demo Driver Dashboard**: Onboarding, verification status, online/offline toggle, incoming ride requests, OTP-verified trip start & completion, daily/monthly earnings.
  - **Admin Control Center**: Analytics charts, user blocking, driver verification, booking CSV export, provider health & fare config, coupons, tickets, audit logs, and Demo/Live mode toggle.
- **PWA, Accessibility & Multilingual**: Light/dark mode, English / Hindi / Kannada (`EN / हिन्दी / ಕನ್ನಡ`), mobile bottom navigation, rule-based support bot, and Demo SOS modal.

---

## Demo Accounts (Ready Out of the Box)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Passenger** | `passenger@ridesync.demo` | `DemoPass@123` |
| **Demo Driver** | `driver@ridesync.demo` | `DemoPass@123` |
| **Administrator** | `admin@ridesync.demo` | `AdminPass@123` |

*(You can also sign in with one click on `/auth`.)*

---

## Quick Start (Local Development)

RideSync runs **PostgreSQL + Prisma ORM** out of the box using an embedded PostgreSQL engine (`@electric-sql/pglite`) when `USE_EMBEDDED_POSTGRES=true`, or connects directly to Docker / Neon / Supabase PostgreSQL when `USE_EMBEDDED_POSTGRES=false`.

```bash
# 1. Install dependencies
npm install
npm --prefix backend install
npm --prefix frontend install

# 2. Generate Prisma Client (ensure no backend Node process is running first on Windows)
npm run db:generate

# 3. Start Backend (:5000) & Frontend (:5173)
npm run dev
```

- Frontend App: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`
- Swagger / OpenAPI Docs: `http://localhost:5000/api/docs`

---

## Testing

```bash
# Backend Vitest + Supertest integration suite + Frontend Vitest component tests
npm test

# End-to-End Playwright tests (requires Playwright browsers)
npm run test:e2e
```

---

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [PostgreSQL ER Diagram](docs/ER_DIAGRAM.md)
- [REST API Guide](docs/API_GUIDE.md)
- [Demo & Live Integration Guide](docs/INTEGRATION_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
