# RideSync — System Architecture

**Tagline:** *One Search. Every Ride. Best Price.*

## High-Level Architecture

```mermaid
flowchart LR
  User["Passenger / Driver / Admin\nReact + Vite + Tailwind + Leaflet"] -->|REST / HTTPS + JWT| API["Express.js REST API\nZod + Helmet + Rate Limit"]
  User <-->|WebSocket| WS["Socket.IO Server\nLive Driver & Status Ticks"]

  API --> Auth["Auth & RBAC\nJWT Access/Refresh + bcrypt"]
  API --> Orch["Provider Orchestrator\nParallel + Timeout + Cache"]
  API --> Loc["Location & Routing Service\nNominatim + OSRM + Fallback"]
  API --> Pay["Payment Service\nRazorpay Test + HMAC Verify"]
  API --> Sim["Demo Ride Simulator\nPolyline GPS + OTP Flow"]

  Orch --> U["UberAdapter\n(Demo / Live)"]
  Orch --> O["OlaAdapter\n(Demo / Live)"]
  Orch --> R["RapidoAdapter\n(Demo / Live)"]
  Orch --> NY["NammaYatriAdapter\n(Demo / Live)"]

  API --> Prisma["Prisma ORM"]
  Sim --> Prisma
  Prisma --> PG[("PostgreSQL Database\nNeon / Supabase / Docker / PGlite")]
```

## Key Architectural Principles

1. **Modular Provider Adapter Pattern**: All four providers implement `IRideProviderAdapter` (`getAvailability`, `getRideOptions`, `getFareEstimate`, `getBookingLink`, `bookRide`, `getRideStatus`, `cancelRide`, `healthCheck`).
2. **Graceful Partial Failures**: `ProviderOrchestrator` executes adapter requests with `Promise.allSettled` and per-adapter timeouts (`2500ms`). If a provider fails or times out, RideSync renders an unavailable notice rather than inventing quotes.
3. **Transparent Demo vs Live Separation**: Demo quotes, simulated drivers, and test-mode payments are explicitly labelled. In `LIVE` mode without configured partner credentials, adapters refuse to fabricate quotes and instead provide verified deep links (`m.uber.com`, `book.olacabs.com`, `rapido.bike`, `nammayatri.in`).
4. **Real-Time Tracking**: Socket.IO rooms (`booking:<id>`, `drivers:online`, `user:<id>`) stream status transitions and driver coordinates without polling.
