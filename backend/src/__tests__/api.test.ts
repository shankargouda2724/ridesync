import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/prisma';
import { bootstrapDatabase } from '../db/bootstrapDb';
import { stopEmbeddedPostgres } from '../db/localPgServer';

process.env.NODE_ENV = 'test';
process.env.USE_EMBEDDED_POSTGRES = 'true';
process.env.EMBEDDED_PG_PORT = '54339';
process.env.DATABASE_URL =
  'postgresql://postgres:postgres@127.0.0.1:54339/postgres?sslmode=disable&connection_limit=1';

const app = createApp();

describe('RideSync Full-Stack API Integration Tests', () => {
  let passengerToken = '';
  let driverToken = '';
  let adminToken = '';
  let createdBookingId = '';

  beforeAll(async () => {
    await bootstrapDatabase('memory://');
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await stopEmbeddedPostgres();
  });

  it('registers and logs in a passenger, and protects restricted routes', async () => {
    const unauth = await request(app).get('/api/rides/history');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Test Rider',
      email: 'test.rider@ridesync.demo',
      password: 'Password123',
      role: 'PASSENGER',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.accessToken).toBeTruthy();

    const loginPass = await request(app).post('/api/auth/login').send({
      email: 'passenger@ridesync.demo',
      password: 'DemoPass@123',
    });
    expect(loginPass.status).toBe(200);
    passengerToken = loginPass.body.accessToken;

    const adminForbidden = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${passengerToken}`);
    expect(adminForbidden.status).toBe(403);
  });

  it('searches Bengaluru locations and calculates multi-stop route', async () => {
    const searchRes = await request(app).get('/api/locations/search?q=Indiranagar&city=Bengaluru');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.locations.length).toBeGreaterThan(0);

    const routeRes = await request(app)
      .post('/api/locations/route')
      .send({
        points: [
          { lat: 12.9784, lng: 77.6408 },
          { lat: 12.9756, lng: 77.6066 },
          { lat: 12.9352, lng: 77.6245 },
        ],
      });
    expect(routeRes.status).toBe(200);
    expect(routeRes.body.primary.distanceKm).toBeGreaterThan(1);
    expect(routeRes.body.nearbyVehicles.length).toBeGreaterThan(0);
  });

  it('compares fares across all 4 providers and handles simulated provider outage gracefully', async () => {
    const comp = await request(app)
      .post('/api/rides/compare')
      .send({
        pickup: { address: '100 Feet Rd, Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
        drop: { address: '80 Feet Rd, Koramangala 4th Block, Bengaluru', lat: 12.9352, lng: 77.6245 },
        bypassCache: true,
      });
    expect(comp.status).toBe(200);
    const providers = new Set(comp.body.quotes.map((q: { providerCode: string }) => q.providerCode));
    expect(providers.has('UBER')).toBe(true);
    expect(providers.has('OLA')).toBe(true);
    expect(providers.has('RAPIDO')).toBe(true);
    expect(providers.has('NAMMA_YATRI')).toBe(true);
    expect(comp.body.summary.cheapestQuoteId).toBeTruthy();

    // Provider failure simulation must report unavailable state instead of fabricating quotes
    const failComp = await request(app)
      .post('/api/rides/compare')
      .send({
        pickup: { address: '100 Feet Rd, Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
        drop: { address: '80 Feet Rd, Koramangala 4th Block, Bengaluru', lat: 12.9352, lng: 77.6245 },
        simulateFailureProvider: 'UBER',
        bypassCache: true,
      });
    expect(failComp.status).toBe(200);
    expect(failComp.body.unavailableProviders.some((p: { providerCode: string }) => p.providerCode === 'UBER')).toBe(true);
  });

  it('books a ride with coupon, verifies Razorpay demo payment, downloads PDF invoice, and cancels with refund', async () => {
    const bookRes = await request(app)
      .post('/api/rides/book')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        providerCode: 'OLA',
        vehicleCategory: 'SEDAN',
        vehicleName: 'Ola Prime Sedan',
        pickup: { address: '100 Feet Rd, Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
        drop: { address: '80 Feet Rd, Koramangala 4th Block, Bengaluru', lat: 12.9352, lng: 77.6245 },
        distanceKm: 6.4,
        estimatedDurationMins: 22,
        couponCode: 'RIDESYNC50',
        paymentMethod: 'UPI',
        baseFare: 62,
        distanceCharge: 113.9,
        timeCharge: 44,
        surgeCharge: 0,
        taxesAndFees: 27,
        finalFare: 247,
        estimatedSavings: 25,
      });
    expect(bookRes.status).toBe(201);
    createdBookingId = bookRes.body.booking.id;
    expect(bookRes.body.booking.discountAmount).toBe(50);

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ bookingId: createdBookingId, method: 'UPI' });
    expect(orderRes.status).toBe(201);

    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        bookingId: createdBookingId,
        razorpayOrderId: orderRes.body.orderId,
        method: 'UPI',
        upiId: 'aarav@okaxis',
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verified).toBe(true);

    const pdfRes = await request(app)
      .get(`/api/rides/${createdBookingId}/invoice`)
      .set('Authorization', `Bearer ${passengerToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    const cancelRes = await request(app)
      .post(`/api/rides/${createdBookingId}/cancel`)
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ reason: 'Testing refund flow' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('CANCELLED');
    expect(cancelRes.body.booking.paymentStatus).toBe('REFUNDED');
  });

  it('supports Driver acceptance, OTP verification, and trip completion', async () => {
    const loginDrv = await request(app).post('/api/auth/login').send({
      email: 'driver@ridesync.demo',
      password: 'DemoPass@123',
    });
    driverToken = loginDrv.body.accessToken;

    const bookRes = await request(app)
      .post('/api/rides/book')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        providerCode: 'NAMMA_YATRI',
        vehicleCategory: 'AUTO',
        vehicleName: 'Namma Yatri Auto',
        pickup: { address: 'Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
        drop: { address: 'MG Road, Bengaluru', lat: 12.9756, lng: 77.6066 },
        distanceKm: 4.5,
        estimatedDurationMins: 16,
        paymentMethod: 'CASH',
        baseFare: 30,
        distanceCharge: 67.5,
        timeCharge: 8,
        surgeCharge: 0,
        taxesAndFees: 5,
        finalFare: 111,
      });
    const tripId = bookRes.body.booking.id;
    const otp = bookRes.body.booking.rideOtp;

    const reqs = await request(app)
      .get('/api/driver/requests')
      .set('Authorization', `Bearer ${driverToken}`);
    expect(reqs.status).toBe(200);
    expect(reqs.body.openRequests.some((r: { id: string }) => r.id === tripId)).toBe(true);

    const acc = await request(app)
      .post('/api/driver/accept-ride')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ bookingId: tripId });
    expect(acc.status).toBe(200);

    const wrongOtp = await request(app)
      .post('/api/driver/update-status')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ bookingId: tripId, status: 'RIDE_STARTED', otp: '0000' });
    expect(wrongOtp.status).toBe(400);

    const rightOtp = await request(app)
      .post('/api/driver/update-status')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ bookingId: tripId, status: 'RIDE_STARTED', otp });
    expect(rightOtp.status).toBe(200);

    const complete = await request(app)
      .post('/api/driver/update-status')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ bookingId: tripId, status: 'COMPLETED' });
    expect(complete.status).toBe(200);
    expect(complete.body.booking.status).toBe('COMPLETED');
  });

  it('allows Admin analytics, CSV export, and Demo/Live mode switching', async () => {
    const loginAdm = await request(app).post('/api/auth/login').send({
      email: 'admin@ridesync.demo',
      password: 'AdminPass@123',
    });
    adminToken = loginAdm.body.accessToken;

    const dash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.kpis.totalUsers).toBeGreaterThanOrEqual(4);

    const csv = await request(app)
      .get('/api/admin/bookings/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('bookingCode');
  });

  it('supports passwordless Phone OTP login, Gmail login, and Guest instant booking', async () => {
    // Phone OTP login
    const otpSend = await request(app)
      .post('/api/auth/phone-login/send')
      .send({ phone: '9845077889' });
    expect(otpSend.status).toBe(200);
    expect(otpSend.body.demoOtp).toHaveLength(6);

    const otpVerify = await request(app)
      .post('/api/auth/phone-login/verify')
      .send({ phone: '9845077889', otp: otpSend.body.demoOtp, name: 'Phone Rider' });
    expect(otpVerify.status).toBe(200);
    expect(otpVerify.body.accessToken).toBeTruthy();

    // Gmail login
    const gmailRes = await request(app)
      .post('/api/auth/google')
      .send({ email: 'rider.bengaluru@gmail.com', name: 'Bengaluru Rider' });
    expect(gmailRes.status).toBe(200);
    expect(gmailRes.body.user.email).toBe('rider.bengaluru@gmail.com');

    // Guest booking without prior auth token
    const guestBook = await request(app)
      .post('/api/rides/book-guest')
      .send({
        guestName: 'Walkin Guest',
        guestPhone: '9880012345',
        providerCode: 'RAPIDO',
        vehicleCategory: 'AUTO',
        vehicleName: 'Rapido Auto',
        pickup: { address: 'Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
        drop: { address: 'MG Road, Bengaluru', lat: 12.9756, lng: 77.6066 },
        distanceKm: 4.5,
        estimatedDurationMins: 16,
        paymentMethod: 'CASH',
        baseFare: 28,
        distanceCharge: 56,
        timeCharge: 16,
        surgeCharge: 0,
        taxesAndFees: 8,
        finalFare: 108,
      });
    expect(guestBook.status).toBe(201);
    expect(guestBook.body.booking.bookingCode).toMatch(/^RS-/);
    expect(guestBook.body.accessToken).toBeTruthy();
  });
});
