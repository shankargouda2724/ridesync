# RideSync — Demo Mode & Live Integration Guide

## 1. Demo Mode (Default, Zero Paid Credentials Required)
RideSync ships ready to run immediately with `APP_MODE=DEMO`:
- **Provider Quotes**: `UberAdapter`, `OlaAdapter`, `RapidoAdapter`, and `NammaYatriAdapter` compute realistic Bengaluru fare estimates using database-backed `ProviderCapability` base/per-km/per-min rates, peak-hour surge logic, and carbon estimates. All quotes are tagged `isDemo: true` and badged **Demo Estimate**.
- **Demo Drivers**: Demo drivers exist solely in RideSync's independent driver module and are never represented as employees of Uber, Ola, Rapido, or Namma Yatri.
- **Payments**: Razorpay test-mode flows simulate order creation and verify HMAC-SHA256 signatures without storing raw card numbers.
- **Safety SOS**: Logs a demonstration event and reminds users to dial `112` in real emergencies in India.

## 2. Enabling Live Mode Integrations

1. **Switch System Mode**: Set `APP_MODE=LIVE` in `.env` or toggle it from the **Admin Control Center** (`PUT /api/admin/settings`).
2. **Official Provider Credentials** (configure in backend `.env`, never in frontend):
   - **Uber**: `UBER_CLIENT_ID`, `UBER_CLIENT_SECRET`, `UBER_SERVER_TOKEN`
   - **Ola**: `OLA_API_KEY`, `OLA_CLIENT_ID`, `OLA_CLIENT_SECRET`
   - **Rapido**: `RAPIDO_PARTNER_API_KEY`
   - **Namma Yatri (Beckn ONDC)**: `NAMMA_YATRI_BECKN_BAP_ID`, `NAMMA_YATRI_API_KEY`
   > Without official partner credentials in `LIVE` mode, RideSync displays an **Unavailable** state and offers the provider's verified deep link instead of fabricating live fares.
3. **Razorpay Test / Live Keys**:
   - Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
4. **Google OAuth**:
   - Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `VITE_GOOGLE_CLIENT_ID`.
5. **OpenStreetMap & OSRM**:
   - Default public endpoints (`nominatim.openstreetmap.org`, `router.project-osrm.org`) are queried with a custom `MAP_USER_AGENT`, 1 req/sec Nominatim throttle, and automatic local fallback. For heavy production traffic, point `NOMINATIM_BASE_URL` and `OSRM_BASE_URL` to self-hosted or commercial instances.
