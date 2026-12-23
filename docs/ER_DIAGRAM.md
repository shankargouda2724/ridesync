# RideSync — PostgreSQL Database ER Diagram

RideSync uses a normalized **22-table** PostgreSQL schema managed with Prisma ORM (`backend/prisma/schema.prisma`).

```mermaid
erDiagram
  USERS ||--o| DRIVERS : "onboards as"
  USERS ||--o{ SAVED_ADDRESSES : "saves"
  USERS ||--o{ BOOKINGS : "books"
  USERS ||--o{ PAYMENTS : "pays"
  USERS ||--o{ REVIEWS : "writes"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--o{ EMERGENCY_CONTACTS : "configures"
  USERS ||--o{ SUPPORT_TICKETS : "submits"
  USERS ||--o{ FAVOURITE_ROUTES : "saves"
  USERS ||--o{ PRICE_ALERTS : "subscribes"
  USERS ||--o{ ADMIN_LOGS : "audits"

  DRIVERS ||--o{ VEHICLES : "owns"
  DRIVERS ||--o{ BOOKINGS : "fulfills"
  DRIVERS ||--o{ REVIEWS : "receives"

  PROVIDERS ||--o{ PROVIDER_CAPABILITIES : "offers"
  PROVIDERS ||--o{ FARE_ESTIMATES : "generates"
  PROVIDERS ||--o{ BOOKINGS : "serves"

  BOOKINGS ||--o{ TRIP_STOPS : "includes"
  BOOKINGS ||--o{ TRIP_STATUS_HISTORY : "tracks"
  BOOKINGS ||--o{ PAYMENTS : "settles"
  BOOKINGS ||--o| REVIEWS : "rated by"
  BOOKINGS ||--o{ SUPPORT_TICKETS : "references"

  FAVOURITE_ROUTES ||--o{ PRICE_ALERTS : "monitors"

  USERS {
    string id PK
    string name
    string email UK
    string role
    float walletBalance
  }
  DRIVERS {
    string id PK
    string userId FK
    string licenseNumber UK
    string verificationStatus
    boolean isOnline
  }
  VEHICLES {
    string id PK
    string driverId FK
    string registrationNumber UK
    string category
    boolean isElectric
  }
  PROVIDERS {
    string id PK
    string code UK
    string mode
    boolean isEnabled
  }
  BOOKINGS {
    string id PK
    string bookingCode UK
    string userId FK
    string driverId FK
    string providerId FK
    string status
    float finalFare
    string rideOtp
  }
  PAYMENTS {
    string id PK
    string bookingId FK
    string userId FK
    string razorpayOrderId UK
    string status
  }
```

Standalone lookup and analytical tables included in `schema.prisma`:
- `locations` (`Location`) — searchable Bengaluru & Indian city landmarks
- `fare_history` (`FareHistory`) — time-of-day route fare logs for trend charts
- `coupons` (`Coupon`) — promo codes with category/provider/validity rules
- `system_settings` (`SystemSetting`) — persistent `APP_MODE` (`DEMO` / `LIVE`) & defaults
