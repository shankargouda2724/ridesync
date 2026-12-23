# RideSync — REST API Documentation

Interactive Swagger / OpenAPI 3.0 documentation is served live by the backend at:
- `GET /api/docs` (Swagger UI)
- `GET /api/docs.json` (OpenAPI JSON spec)

## Key Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register Passenger or Demo Driver
- `POST /api/auth/login` — Login (returns JWT access + refresh tokens and HttpOnly cookie)
- `POST /api/auth/logout` — Revoke refresh token
- `POST /api/auth/refresh` — Rotate JWT access/refresh tokens
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password`
- `POST /api/auth/google` — Gmail / Google Sign-In (Live OAuth when `GOOGLE_CLIENT_ID` is set; transparent Demo Google Sign-In otherwise)
- `POST /api/auth/phone-login/send` & `POST /api/auth/phone-login/verify` — Passwordless Phone Number + OTP sign-in
- `GET /api/auth/me` — Authenticated user profile

### Rides & Comparison (`/api/rides`)
- `POST /api/rides/compare` — Parallel fare comparison across Uber, Ola, Rapido, Namma Yatri + Smart Scoring
- `GET /api/rides/fare-trends` — Historical time-of-day fare trend series
- `POST /api/rides/book` — Create booking, apply promo coupon, start demo simulation
- `POST /api/rides/book-guest` — Instant guest checkout booking (creates passenger session seamlessly)
- `POST /api/rides/:id/start-demo-now` — Trigger demo live simulation immediately for scheduled rides
- `GET /api/rides/history` — Passenger trip history
- `GET /api/rides/:id` — Full booking details (stops, timeline, payment, driver, review)
- `GET /api/rides/:id/status` — Current status & OTP
- `POST /api/rides/:id/cancel` — Cancel ride and refund prepaid demo fare to wallet
- `POST /api/rides/:id/review` — Submit star rating & tags
- `GET /api/rides/:id/invoice` — Download generated PDF invoice
- `GET /api/rides/shared/:shareToken` — Public read-only shared trip endpoint

### Providers & Locations
- `GET /api/providers` & `GET /api/providers/health`
- `GET /api/providers/coupons` & `POST /api/providers/coupons/validate`
- `GET /api/locations/search`, `GET /api/locations/reverse`, `GET /api/locations/popular`, `POST /api/locations/route`

### Payments (`/api/payments`)
- `POST /api/payments/create-order` — Create Razorpay test-mode or live order
- `POST /api/payments/verify` — Verify HMAC-SHA256 signature & capture payment
- `POST /api/payments/wallet/create-order` & `POST /api/payments/wallet/verify` — Razorpay Checkout wallet top-up
- `POST /api/payments/webhook` — Verify `x-razorpay-signature` webhook payload (`payment.captured`, `order.paid`, `payment.failed`)
- `GET /api/payments/history`

### Passenger, Driver & Admin
- `/api/users/*` — Profile, Saved Addresses, Emergency Contacts, Demo SOS, Safety Report, Wallet Top-Up, Favourite Routes, Price Alerts, Notifications, Stats
- `/api/driver/*` — Driver Onboarding, Availability, Incoming Requests, Accept/Reject, OTP-verified Status Updates, Earnings
- `/api/admin/*` — Analytics KPIs, User Blocking, Driver Verification, CSV Export, Provider Fare Config, Coupons, Tickets, Reviews, Audit Logs, Demo/Live Mode Toggle
- `/api/support/*` — FAQs, Support Tickets, Rule-Based Chatbot
