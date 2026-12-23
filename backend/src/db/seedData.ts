import bcrypt from 'bcryptjs';
import {
  AddressLabel,
  BookingStatus,
  DiscountType,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  ProviderCode,
  ProviderMode,
  TicketCategory,
  TicketStatus,
  UserRole,
  VehicleCategory,
  VerificationStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma';

export async function runSeed(): Promise<void> {
  console.log('[RideSync Seed] Seeding PostgreSQL database...');

  const passHash = await bcrypt.hash('DemoPass@123', 10);
  const adminHash = await bcrypt.hash('AdminPass@123', 10);

  // 1. System Settings
  await prisma.systemSetting.upsert({
    where: { key: 'APP_MODE' },
    update: { value: 'DEMO' },
    create: { key: 'APP_MODE', value: 'DEMO' },
  });
  await prisma.systemSetting.upsert({
    where: { key: 'DEFAULT_CITY' },
    update: { value: 'Bengaluru' },
    create: { key: 'DEFAULT_CITY', value: 'Bengaluru' },
  });

  // 2. Demo Users (Passenger, Drivers, Admin)
  const passenger = await prisma.user.upsert({
    where: { email: 'passenger@ridesync.demo' },
    update: {},
    create: {
      name: 'Aarav Sharma',
      email: 'passenger@ridesync.demo',
      phone: '+919845011122',
      passwordHash: passHash,
      role: UserRole.PASSENGER,
      emailVerified: true,
      phoneVerified: true,
      walletBalance: 1250,
      preferredLanguage: 'en',
      preferredPaymentMethod: PaymentMethod.UPI,
    },
  });

  const driverUser1 = await prisma.user.upsert({
    where: { email: 'driver@ridesync.demo' },
    update: {},
    create: {
      name: 'Ramesh Gowda',
      email: 'driver@ridesync.demo',
      phone: '+919845022233',
      passwordHash: passHash,
      role: UserRole.DRIVER,
      emailVerified: true,
      phoneVerified: true,
      walletBalance: 450,
    },
  });

  const driverUser2 = await prisma.user.upsert({
    where: { email: 'kiran.driver@ridesync.demo' },
    update: {},
    create: {
      name: 'Kiran Shetty',
      email: 'kiran.driver@ridesync.demo',
      phone: '+919845033344',
      passwordHash: passHash,
      role: UserRole.DRIVER,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  const driverUser3 = await prisma.user.upsert({
    where: { email: 'suresh.pending@ridesync.demo' },
    update: {},
    create: {
      name: 'Suresh Naik',
      email: 'suresh.pending@ridesync.demo',
      phone: '+919845044455',
      passwordHash: passHash,
      role: UserRole.DRIVER,
      emailVerified: true,
      phoneVerified: false,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@ridesync.demo' },
    update: {},
    create: {
      name: 'Meera Krishnan',
      email: 'admin@ridesync.demo',
      phone: '+919845099900',
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  // 3. Demo Drivers & Vehicles
  const driver1 = await prisma.driver.upsert({
    where: { userId: driverUser1.id },
    update: {},
    create: {
      userId: driverUser1.id,
      licenseNumber: 'KA03-20190044128',
      aadharLast4: '4821',
      documentStatusNote: 'All KYC documents verified for RideSync Demo',
      verificationStatus: VerificationStatus.VERIFIED,
      isOnline: true,
      currentLat: 12.9716,
      currentLng: 77.5946,
      rating: 4.9,
      totalTrips: 312,
      totalEarnings: 64200,
      isDemoDriver: true,
    },
  });

  const driver2 = await prisma.driver.upsert({
    where: { userId: driverUser2.id },
    update: {},
    create: {
      userId: driverUser2.id,
      licenseNumber: 'KA05-20200077319',
      aadharLast4: '9104',
      documentStatusNote: 'EV fleet verified demo driver',
      verificationStatus: VerificationStatus.VERIFIED,
      isOnline: true,
      currentLat: 12.9352,
      currentLng: 77.6245,
      rating: 4.8,
      totalTrips: 198,
      totalEarnings: 48900,
      isDemoDriver: true,
    },
  });

  await prisma.driver.upsert({
    where: { userId: driverUser3.id },
    update: {},
    create: {
      userId: driverUser3.id,
      licenseNumber: 'KA01-20230011890',
      aadharLast4: '3317',
      documentStatusNote: 'Awaiting admin RC & DL review',
      verificationStatus: VerificationStatus.PENDING,
      isOnline: false,
      currentLat: 12.9698,
      currentLng: 77.75,
      rating: 4.7,
      totalTrips: 0,
      totalEarnings: 0,
      isDemoDriver: true,
    },
  });

  await prisma.vehicle.upsert({
    where: { registrationNumber: 'KA-03-RS-4821' },
    update: {},
    create: {
      driverId: driver1.id,
      registrationNumber: 'KA-03-RS-4821',
      make: 'Maruti Suzuki',
      model: 'Dzire Tour S',
      color: 'Pearl White',
      category: VehicleCategory.SEDAN,
      capacity: 4,
      isElectric: false,
      fuelType: 'CNG',
    },
  });

  await prisma.vehicle.upsert({
    where: { registrationNumber: 'KA-05-EV-9104' },
    update: {},
    create: {
      driverId: driver2.id,
      registrationNumber: 'KA-05-EV-9104',
      make: 'Tata',
      model: 'Tigor EV',
      color: 'Teal Blue',
      category: VehicleCategory.EV,
      capacity: 4,
      isElectric: true,
      fuelType: 'Electric',
    },
  });

  // 4. Providers & Capabilities
  const providersData: Array<{
    code: ProviderCode;
    name: string;
    tagline: string;
    brandColor: string;
    websiteUrl: string;
    caps: Array<{
      vehicleCategory: VehicleCategory;
      displayName: string;
      seatingCapacity: number;
      baseFare: number;
      perKmRate: number;
      perMinRate: number;
      minFare: number;
      bookingFee: number;
      isElectric?: boolean;
      carbonGramsPerKm: number;
      cancellationPolicy: string;
      deepLinkTemplate: string;
    }>;
  }> = [
    {
      code: ProviderCode.UBER,
      name: 'Uber',
      tagline: 'Global rides & green electric cabs',
      brandColor: '#111827',
      websiteUrl: 'https://www.uber.com/in/en/',
      caps: [
        {
          vehicleCategory: VehicleCategory.BIKE_TAXI,
          displayName: 'Uber Moto',
          seatingCapacity: 1,
          baseFare: 20,
          perKmRate: 7.5,
          perMinRate: 1.0,
          minFare: 30,
          bookingFee: 5,
          carbonGramsPerKm: 42,
          cancellationPolicy: 'Free cancellation up to 3 mins after driver assignment; INR 15 fee thereafter.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
        {
          vehicleCategory: VehicleCategory.AUTO,
          displayName: 'Uber Auto',
          seatingCapacity: 3,
          baseFare: 30,
          perKmRate: 13.5,
          perMinRate: 1.2,
          minFare: 36,
          bookingFee: 8,
          carbonGramsPerKm: 68,
          cancellationPolicy: 'Free cancellation before driver arrives; INR 20 fee after 5 mins.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
        {
          vehicleCategory: VehicleCategory.MINI,
          displayName: 'Uber Go',
          seatingCapacity: 4,
          baseFare: 48,
          perKmRate: 15.5,
          perMinRate: 1.8,
          minFare: 75,
          bookingFee: 14,
          carbonGramsPerKm: 118,
          cancellationPolicy: 'Free cancellation within 3 mins of booking; INR 50 fee post driver arrival.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
        {
          vehicleCategory: VehicleCategory.SEDAN,
          displayName: 'Uber Premier',
          seatingCapacity: 4,
          baseFare: 65,
          perKmRate: 18.5,
          perMinRate: 2.1,
          minFare: 110,
          bookingFee: 18,
          carbonGramsPerKm: 132,
          cancellationPolicy: 'Free cancellation within 3 mins; INR 60 fee thereafter.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
        {
          vehicleCategory: VehicleCategory.SUV,
          displayName: 'Uber XL',
          seatingCapacity: 6,
          baseFare: 95,
          perKmRate: 24.0,
          perMinRate: 2.5,
          minFare: 160,
          bookingFee: 22,
          carbonGramsPerKm: 168,
          cancellationPolicy: 'Free cancellation within 3 mins; INR 75 fee thereafter.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
        {
          vehicleCategory: VehicleCategory.EV,
          displayName: 'Uber Green',
          seatingCapacity: 4,
          baseFare: 52,
          perKmRate: 16.0,
          perMinRate: 1.7,
          minFare: 85,
          bookingFee: 12,
          isElectric: true,
          carbonGramsPerKm: 18,
          cancellationPolicy: 'Free cancellation within 4 mins; INR 45 fee thereafter.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
        {
          vehicleCategory: VehicleCategory.AIRPORT,
          displayName: 'Uber Airport Priority',
          seatingCapacity: 4,
          baseFare: 120,
          perKmRate: 19.5,
          perMinRate: 2.0,
          minFare: 450,
          bookingFee: 35,
          carbonGramsPerKm: 130,
          cancellationPolicy: 'Free cancellation up to 60 mins prior for scheduled airport pickups.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
        {
          vehicleCategory: VehicleCategory.RENTALS,
          displayName: 'Uber Rentals (2h/20km)',
          seatingCapacity: 4,
          baseFare: 399,
          perKmRate: 14.0,
          perMinRate: 2.0,
          minFare: 499,
          bookingFee: 25,
          carbonGramsPerKm: 125,
          cancellationPolicy: 'Free cancellation up to 15 mins before rental slot.',
          deepLinkTemplate: 'https://m.uber.com/ul/',
        },
      ],
    },
    {
      code: ProviderCode.OLA,
      name: 'Ola',
      tagline: 'Wide coverage across bikes, autos & cabs',
      brandColor: '#65A30D',
      websiteUrl: 'https://www.olacabs.com/',
      caps: [
        {
          vehicleCategory: VehicleCategory.BIKE_TAXI,
          displayName: 'Ola Bike',
          seatingCapacity: 1,
          baseFare: 19,
          perKmRate: 7.2,
          perMinRate: 0.9,
          minFare: 28,
          bookingFee: 5,
          carbonGramsPerKm: 42,
          cancellationPolicy: 'Free cancellation within 2 mins; INR 15 thereafter.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
        {
          vehicleCategory: VehicleCategory.AUTO,
          displayName: 'Ola Auto',
          seatingCapacity: 3,
          baseFare: 30,
          perKmRate: 13.0,
          perMinRate: 1.1,
          minFare: 35,
          bookingFee: 7,
          carbonGramsPerKm: 68,
          cancellationPolicy: 'Free cancellation up to 3 mins; INR 20 fee after arrival.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
        {
          vehicleCategory: VehicleCategory.MINI,
          displayName: 'Ola Mini',
          seatingCapacity: 4,
          baseFare: 45,
          perKmRate: 15.0,
          perMinRate: 1.7,
          minFare: 70,
          bookingFee: 12,
          carbonGramsPerKm: 115,
          cancellationPolicy: 'Free cancellation within 3 mins; INR 50 fee thereafter.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
        {
          vehicleCategory: VehicleCategory.SEDAN,
          displayName: 'Ola Prime Sedan',
          seatingCapacity: 4,
          baseFare: 62,
          perKmRate: 17.8,
          perMinRate: 2.0,
          minFare: 105,
          bookingFee: 16,
          carbonGramsPerKm: 130,
          cancellationPolicy: 'Free cancellation within 3 mins; INR 60 fee thereafter.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
        {
          vehicleCategory: VehicleCategory.SUV,
          displayName: 'Ola Prime SUV',
          seatingCapacity: 6,
          baseFare: 90,
          perKmRate: 23.0,
          perMinRate: 2.4,
          minFare: 155,
          bookingFee: 20,
          carbonGramsPerKm: 165,
          cancellationPolicy: 'Free cancellation within 3 mins; INR 75 fee thereafter.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
        {
          vehicleCategory: VehicleCategory.PREMIUM,
          displayName: 'Ola Lux',
          seatingCapacity: 4,
          baseFare: 140,
          perKmRate: 28.0,
          perMinRate: 3.0,
          minFare: 260,
          bookingFee: 28,
          carbonGramsPerKm: 155,
          cancellationPolicy: 'Free cancellation up to 5 mins; INR 100 fee thereafter.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
        {
          vehicleCategory: VehicleCategory.EV,
          displayName: 'Ola Electric Cab',
          seatingCapacity: 4,
          baseFare: 48,
          perKmRate: 14.5,
          perMinRate: 1.5,
          minFare: 79,
          bookingFee: 10,
          isElectric: true,
          carbonGramsPerKm: 16,
          cancellationPolicy: 'Free cancellation within 4 mins; INR 40 thereafter.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
        {
          vehicleCategory: VehicleCategory.OUTSTATION,
          displayName: 'Ola Outstation Sedan',
          seatingCapacity: 4,
          baseFare: 220,
          perKmRate: 16.5,
          perMinRate: 1.2,
          minFare: 650,
          bookingFee: 40,
          carbonGramsPerKm: 132,
          cancellationPolicy: 'Free cancellation up to 2 hours prior to departure.',
          deepLinkTemplate: 'https://book.olacabs.com/',
        },
      ],
    },
    {
      code: ProviderCode.RAPIDO,
      name: 'Rapido',
      tagline: 'Fastest urban bike taxis, autos & cabs',
      brandColor: '#F59E0B',
      websiteUrl: 'https://www.rapido.bike/',
      caps: [
        {
          vehicleCategory: VehicleCategory.BIKE_TAXI,
          displayName: 'Rapido Bike',
          seatingCapacity: 1,
          baseFare: 16,
          perKmRate: 6.5,
          perMinRate: 0.8,
          minFare: 25,
          bookingFee: 4,
          carbonGramsPerKm: 38,
          cancellationPolicy: 'Zero cancellation fee within 2 mins; INR 10 fee thereafter.',
          deepLinkTemplate: 'https://www.rapido.bike/',
        },
        {
          vehicleCategory: VehicleCategory.AUTO,
          displayName: 'Rapido Auto',
          seatingCapacity: 3,
          baseFare: 28,
          perKmRate: 12.5,
          perMinRate: 1.0,
          minFare: 32,
          bookingFee: 5,
          carbonGramsPerKm: 65,
          cancellationPolicy: 'Free cancellation before Captain reaches pickup; INR 15 thereafter.',
          deepLinkTemplate: 'https://www.rapido.bike/',
        },
        {
          vehicleCategory: VehicleCategory.MINI,
          displayName: 'Rapido Cab Economy',
          seatingCapacity: 4,
          baseFare: 42,
          perKmRate: 14.2,
          perMinRate: 1.5,
          minFare: 65,
          bookingFee: 9,
          carbonGramsPerKm: 114,
          cancellationPolicy: 'Free cancellation within 3 mins; INR 40 thereafter.',
          deepLinkTemplate: 'https://www.rapido.bike/',
        },
        {
          vehicleCategory: VehicleCategory.SEDAN,
          displayName: 'Rapido Cab Premium',
          seatingCapacity: 4,
          baseFare: 58,
          perKmRate: 17.0,
          perMinRate: 1.8,
          minFare: 99,
          bookingFee: 12,
          carbonGramsPerKm: 128,
          cancellationPolicy: 'Free cancellation within 3 mins; INR 50 thereafter.',
          deepLinkTemplate: 'https://www.rapido.bike/',
        },
      ],
    },
    {
      code: ProviderCode.NAMMA_YATRI,
      name: 'Namma Yatri',
      tagline: 'Open-mobility zero-commission driver-first rides',
      brandColor: '#059669',
      websiteUrl: 'https://nammayatri.in/',
      caps: [
        {
          vehicleCategory: VehicleCategory.AUTO,
          displayName: 'Namma Yatri Auto',
          seatingCapacity: 3,
          baseFare: 30,
          perKmRate: 15.0,
          perMinRate: 0.5,
          minFare: 30,
          bookingFee: 0,
          carbonGramsPerKm: 64,
          cancellationPolicy: 'Transparent no-fee cancellation before pickup arrival.',
          deepLinkTemplate: 'https://nammayatri.in/',
        },
        {
          vehicleCategory: VehicleCategory.MINI,
          displayName: 'Namma Yatri Non-AC Cab',
          seatingCapacity: 4,
          baseFare: 44,
          perKmRate: 14.0,
          perMinRate: 1.2,
          minFare: 64,
          bookingFee: 0,
          carbonGramsPerKm: 112,
          cancellationPolicy: 'Zero platform commission; free cancellation within 4 mins.',
          deepLinkTemplate: 'https://nammayatri.in/',
        },
        {
          vehicleCategory: VehicleCategory.SEDAN,
          displayName: 'Namma Yatri AC Cab',
          seatingCapacity: 4,
          baseFare: 55,
          perKmRate: 16.5,
          perMinRate: 1.5,
          minFare: 90,
          bookingFee: 0,
          carbonGramsPerKm: 126,
          cancellationPolicy: 'Zero platform commission; free cancellation within 4 mins.',
          deepLinkTemplate: 'https://nammayatri.in/',
        },
        {
          vehicleCategory: VehicleCategory.EV,
          displayName: 'Namma Yatri e-Auto',
          seatingCapacity: 3,
          baseFare: 28,
          perKmRate: 13.5,
          perMinRate: 0.5,
          minFare: 30,
          bookingFee: 0,
          isElectric: true,
          carbonGramsPerKm: 12,
          cancellationPolicy: 'Zero cancellation fee within 4 mins.',
          deepLinkTemplate: 'https://nammayatri.in/',
        },
      ],
    },
  ];

  const providerMap = new Map<ProviderCode, string>();
  for (const p of providersData) {
    const prov = await prisma.provider.upsert({
      where: { code: p.code },
      update: { name: p.name, tagline: p.tagline, brandColor: p.brandColor, websiteUrl: p.websiteUrl },
      create: {
        code: p.code,
        name: p.name,
        tagline: p.tagline,
        brandColor: p.brandColor,
        websiteUrl: p.websiteUrl,
        isEnabled: true,
        mode: ProviderMode.DEMO,
      },
    });
    providerMap.set(p.code, prov.id);

    for (const cap of p.caps) {
      await prisma.providerCapability.upsert({
        where: {
          providerId_vehicleCategory: {
            providerId: prov.id,
            vehicleCategory: cap.vehicleCategory,
          },
        },
        update: {
          displayName: cap.displayName,
          seatingCapacity: cap.seatingCapacity,
          baseFare: cap.baseFare,
          perKmRate: cap.perKmRate,
          perMinRate: cap.perMinRate,
          minFare: cap.minFare,
          bookingFee: cap.bookingFee,
          isElectric: Boolean(cap.isElectric),
          carbonGramsPerKm: cap.carbonGramsPerKm,
          cancellationPolicy: cap.cancellationPolicy,
          deepLinkTemplate: cap.deepLinkTemplate,
        },
        create: {
          providerId: prov.id,
          vehicleCategory: cap.vehicleCategory,
          displayName: cap.displayName,
          seatingCapacity: cap.seatingCapacity,
          supportsDirectBooking: true,
          supportsDeepLink: true,
          supportsLiveTracking: true,
          baseFare: cap.baseFare,
          perKmRate: cap.perKmRate,
          perMinRate: cap.perMinRate,
          minFare: cap.minFare,
          bookingFee: cap.bookingFee,
          isElectric: Boolean(cap.isElectric),
          carbonGramsPerKm: cap.carbonGramsPerKm,
          cancellationPolicy: cap.cancellationPolicy,
          deepLinkTemplate: cap.deepLinkTemplate,
        },
      });
    }
  }

  // 5. Bengaluru & Indian Cities Locations
  const locations = [
    { name: 'Indiranagar 100 Feet Road', address: '100 Feet Rd, Indiranagar, Bengaluru', area: 'Indiranagar', city: 'Bengaluru', lat: 12.9784, lng: 77.6408, isPopular: true, category: 'HUB' },
    { name: 'Koramangala 4th Block', address: '80 Feet Rd, Koramangala 4th Block, Bengaluru', area: 'Koramangala', city: 'Bengaluru', lat: 12.9352, lng: 77.6245, isPopular: true, category: 'HUB' },
    { name: 'MG Road Metro Station', address: 'Mahatma Gandhi Rd, Ashok Nagar, Bengaluru', area: 'MG Road', city: 'Bengaluru', lat: 12.9756, lng: 77.6066, isPopular: true, category: 'TRANSIT' },
    { name: 'Whitefield ITPL', address: 'ITPL Main Rd, Pattandur Agrahara, Whitefield, Bengaluru', area: 'Whitefield', city: 'Bengaluru', lat: 12.9855, lng: 77.7369, isPopular: true, category: 'TECH_PARK' },
    { name: 'Electronic City Phase 1', address: 'Hosur Rd, Electronic City Phase I, Bengaluru', area: 'Electronic City', city: 'Bengaluru', lat: 12.8452, lng: 77.6602, isPopular: true, category: 'TECH_PARK' },
    { name: 'Kempegowda International Airport (BLR)', address: 'KIAL Rd, Devanahalli, Bengaluru', area: 'Devanahalli', city: 'Bengaluru', lat: 13.1986, lng: 77.7066, isPopular: true, category: 'AIRPORT' },
    { name: 'Majestic KSR Bengaluru City Railway Station', address: 'Kempegowda Bus Station Rd, Majestic, Bengaluru', area: 'Majestic', city: 'Bengaluru', lat: 12.9767, lng: 77.5713, isPopular: true, category: 'TRANSIT' },
    { name: 'HSR Layout Sector 2', address: '27th Main Rd, Sector 2, HSR Layout, Bengaluru', area: 'HSR Layout', city: 'Bengaluru', lat: 12.9116, lng: 77.6474, isPopular: true, category: 'RESIDENTIAL' },
    { name: 'Manyata Tech Park', address: 'Outer Ring Rd, Nagavara, Bengaluru', area: 'Hebbal', city: 'Bengaluru', lat: 13.0458, lng: 77.6203, isPopular: true, category: 'TECH_PARK' },
    { name: 'Cubbon Park / Vidhana Soudha', address: 'Kasturba Rd, Sampangi Rama Nagar, Bengaluru', area: 'Central Bengaluru', city: 'Bengaluru', lat: 12.9763, lng: 77.5929, isPopular: true, category: 'LANDMARK' },
    { name: 'Jayanagar 4th Block Shopping Complex', address: '11th Main Rd, 4th Block, Jayanagar, Bengaluru', area: 'Jayanagar', city: 'Bengaluru', lat: 12.9299, lng: 77.5838, isPopular: false, category: 'HUB' },
    { name: 'Bellandur Ecospace', address: 'Outer Ring Rd, Bellandur, Bengaluru', area: 'Bellandur', city: 'Bengaluru', lat: 12.9279, lng: 77.6762, isPopular: false, category: 'TECH_PARK' },
    // Other Indian Cities
    { name: 'Connaught Place', address: 'Rajiv Chowk, Connaught Place, New Delhi', area: 'Central Delhi', city: 'Delhi NCR', state: 'Delhi', lat: 28.6315, lng: 77.2167, isPopular: true, category: 'HUB' },
    { name: 'Bandra Kurla Complex (BKC)', address: 'G Block BKC, Bandra East, Mumbai', area: 'BKC', city: 'Mumbai', state: 'Maharashtra', lat: 19.0653, lng: 72.8681, isPopular: true, category: 'TECH_PARK' },
    { name: 'HITEC City Mindspace', address: 'Madhapur, HITEC City, Hyderabad', area: 'HITEC City', city: 'Hyderabad', state: 'Telangana', lat: 17.4435, lng: 78.3772, isPopular: true, category: 'TECH_PARK' },
    { name: 'Tidel Park Taramani', address: 'Rajiv Gandhi Salai, Taramani, Chennai', area: 'Taramani', city: 'Chennai', state: 'Tamil Nadu', lat: 12.9896, lng: 80.2485, isPopular: true, category: 'TECH_PARK' },
  ];

  const existingLocCount = await prisma.location.count();
  if (existingLocCount === 0) {
    await prisma.location.createMany({ data: locations });
  }

  // 6. Saved Addresses for Demo Passenger
  const existingSaved = await prisma.savedAddress.count({ where: { userId: passenger.id } });
  if (existingSaved === 0) {
    await prisma.savedAddress.createMany({
      data: [
        {
          userId: passenger.id,
          label: AddressLabel.HOME,
          customName: 'Home (Indiranagar)',
          address: '100 Feet Rd, Indiranagar, Bengaluru',
          lat: 12.9784,
          lng: 77.6408,
        },
        {
          userId: passenger.id,
          label: AddressLabel.WORK,
          customName: 'Work (Manyata Tech Park)',
          address: 'Outer Ring Rd, Nagavara, Bengaluru',
          lat: 13.0458,
          lng: 77.6203,
        },
      ],
    });
  }

  // 7. Coupons
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const coupons = [
    {
      code: 'RIDESYNC50',
      title: 'Flat INR 50 Off Your Ride',
      description: 'Valid on Mini, Sedan, SUV & EV bookings above INR 120.',
      discountType: DiscountType.FLAT,
      discountValue: 50,
      maxDiscount: 50,
      minFare: 120,
      validUntil: nextYear,
    },
    {
      code: 'GREEN20',
      title: '20% Off Electric Vehicles',
      description: 'Save up to INR 75 on eco-friendly EV rides across Bengaluru.',
      discountType: DiscountType.PERCENT,
      discountValue: 20,
      maxDiscount: 75,
      minFare: 70,
      vehicleCategory: VehicleCategory.EV,
      validUntil: nextYear,
    },
    {
      code: 'BIKE15',
      title: 'INR 15 Off Bike Taxis',
      description: 'Instant INR 15 discount on Rapido, Ola, and Uber Moto bike taxis.',
      discountType: DiscountType.FLAT,
      discountValue: 15,
      maxDiscount: 15,
      minFare: 30,
      vehicleCategory: VehicleCategory.BIKE_TAXI,
      validUntil: nextYear,
    },
    {
      code: 'BLRAIRPORT100',
      title: 'INR 100 Off Airport Rides',
      description: 'Flat INR 100 off rides to or from Kempegowda International Airport.',
      discountType: DiscountType.FLAT,
      discountValue: 100,
      maxDiscount: 100,
      minFare: 350,
      validUntil: nextYear,
    },
  ];
  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: {},
      create: c,
    });
  }

  // 8. Sample Bookings, Payments, Reviews & Fare History
  const existingBookings = await prisma.booking.count();
  if (existingBookings === 0) {
    const nammaId = providerMap.get(ProviderCode.NAMMA_YATRI)!;
    const uberId = providerMap.get(ProviderCode.UBER)!;
    const rapidoId = providerMap.get(ProviderCode.RAPIDO)!;

    const completedBooking = await prisma.booking.create({
      data: {
        bookingCode: 'RS-BLR101',
        userId: passenger.id,
        driverId: driver1.id,
        providerId: nammaId,
        providerCode: ProviderCode.NAMMA_YATRI,
        vehicleCategory: VehicleCategory.AUTO,
        vehicleName: 'Namma Yatri Auto',
        pickupAddress: '100 Feet Rd, Indiranagar, Bengaluru',
        pickupLat: 12.9784,
        pickupLng: 77.6408,
        dropAddress: '80 Feet Rd, Koramangala 4th Block, Bengaluru',
        dropLat: 12.9352,
        dropLng: 77.6245,
        distanceKm: 6.4,
        estimatedDurationMins: 22,
        status: BookingStatus.COMPLETED,
        baseFare: 30,
        distanceCharge: 96,
        timeCharge: 11,
        surgeCharge: 0,
        taxesAndFees: 6.85,
        discountAmount: 0,
        finalFare: 144,
        estimatedSavings: 34,
        paymentMethod: PaymentMethod.UPI,
        paymentStatus: PaymentStatus.PAID,
        rideOtp: '4829',
        isDemo: true,
        completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.payment.create({
      data: {
        bookingId: completedBooking.id,
        userId: passenger.id,
        amount: 144,
        method: PaymentMethod.UPI,
        status: PaymentStatus.CAPTURED,
        razorpayOrderId: 'order_demo_blr101',
        razorpayPaymentId: 'pay_demo_blr101',
        isDemo: true,
      },
    });

    await prisma.review.create({
      data: {
        bookingId: completedBooking.id,
        userId: passenger.id,
        driverId: driver1.id,
        rating: 5,
        comment: 'Smooth ride through Domlur flyover, polite driver and exact fare!',
        tags: ['On Time', 'Clean Vehicle', 'Polite'],
      },
    });

    await prisma.booking.create({
      data: {
        bookingCode: 'RS-BLR102',
        userId: passenger.id,
        driverId: driver2.id,
        providerId: uberId,
        providerCode: ProviderCode.UBER,
        vehicleCategory: VehicleCategory.EV,
        vehicleName: 'Uber Green',
        pickupAddress: 'Mahatma Gandhi Rd, Ashok Nagar, Bengaluru',
        pickupLat: 12.9756,
        pickupLng: 77.6066,
        dropAddress: 'ITPL Main Rd, Pattandur Agrahara, Whitefield, Bengaluru',
        dropLat: 12.9855,
        dropLng: 77.7369,
        distanceKm: 17.8,
        estimatedDurationMins: 48,
        status: BookingStatus.COMPLETED,
        baseFare: 52,
        distanceCharge: 284.8,
        timeCharge: 81.6,
        surgeCharge: 0,
        taxesAndFees: 32.92,
        discountAmount: 50,
        finalFare: 401,
        estimatedSavings: 89,
        couponCode: 'RIDESYNC50',
        paymentMethod: PaymentMethod.CARD,
        paymentStatus: PaymentStatus.PAID,
        rideOtp: '7712',
        isDemo: true,
        completedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.booking.create({
      data: {
        bookingCode: 'RS-BLR103',
        userId: passenger.id,
        providerId: rapidoId,
        providerCode: ProviderCode.RAPIDO,
        vehicleCategory: VehicleCategory.BIKE_TAXI,
        vehicleName: 'Rapido Bike',
        pickupAddress: '27th Main Rd, Sector 2, HSR Layout, Bengaluru',
        pickupLat: 12.9116,
        pickupLng: 77.6474,
        dropAddress: '80 Feet Rd, Koramangala 4th Block, Bengaluru',
        dropLat: 12.9352,
        dropLng: 77.6245,
        distanceKm: 4.1,
        estimatedDurationMins: 13,
        status: BookingStatus.CANCELLED,
        baseFare: 16,
        distanceCharge: 26.65,
        timeCharge: 10.4,
        surgeCharge: 0,
        taxesAndFees: 6.65,
        discountAmount: 15,
        finalFare: 45,
        estimatedSavings: 20,
        paymentMethod: PaymentMethod.WALLET,
        paymentStatus: PaymentStatus.REFUNDED,
        rideOtp: '1934',
        cancelledBy: 'PASSENGER',
        cancellationReason: 'Plan changed before pickup',
        isDemo: true,
      },
    });
  }

  // 9. Historical Fare Data for Price Trend Charts
  const existingHistory = await prisma.fareHistory.count();
  if (existingHistory === 0) {
    const historyRows = [];
    const hours = [6, 9, 12, 15, 18, 21, 23];
    for (const h of hours) {
      const surge = h === 9 || h === 18 ? 1.25 : 1.0;
      const recordedAt = new Date();
      recordedAt.setHours(h, 0, 0, 0);
      historyRows.push(
        {
          routeKey: 'indiranagar-koramangala',
          originName: 'Indiranagar',
          destName: 'Koramangala',
          providerCode: ProviderCode.UBER,
          vehicleCategory: VehicleCategory.MINI,
          fare: Math.round(165 * surge),
          surgeMultiplier: surge,
          recordedAt,
        },
        {
          routeKey: 'indiranagar-koramangala',
          originName: 'Indiranagar',
          destName: 'Koramangala',
          providerCode: ProviderCode.OLA,
          vehicleCategory: VehicleCategory.MINI,
          fare: Math.round(158 * surge),
          surgeMultiplier: surge,
          recordedAt,
        },
        {
          routeKey: 'indiranagar-koramangala',
          originName: 'Indiranagar',
          destName: 'Koramangala',
          providerCode: ProviderCode.RAPIDO,
          vehicleCategory: VehicleCategory.AUTO,
          fare: Math.round(115 * (surge > 1 ? 1.1 : 1.0)),
          surgeMultiplier: surge > 1 ? 1.1 : 1.0,
          recordedAt,
        },
        {
          routeKey: 'indiranagar-koramangala',
          originName: 'Indiranagar',
          destName: 'Koramangala',
          providerCode: ProviderCode.NAMMA_YATRI,
          vehicleCategory: VehicleCategory.AUTO,
          fare: Math.round(120 * (surge > 1 ? 1.05 : 1.0)),
          surgeMultiplier: surge > 1 ? 1.05 : 1.0,
          recordedAt,
        }
      );
    }
    await prisma.fareHistory.createMany({ data: historyRows });
  }

  // 10. Emergency Contact, Favourite Route, Price Alert, Support Ticket, Notifications
  const existingContacts = await prisma.emergencyContact.count({ where: { userId: passenger.id } });
  if (existingContacts === 0) {
    await prisma.emergencyContact.create({
      data: {
        userId: passenger.id,
        name: 'Priya Sharma',
        phone: '+919845088899',
        relationship: 'Sister',
      },
    });
  }

  const existingFav = await prisma.favouriteRoute.count({ where: { userId: passenger.id } });
  if (existingFav === 0) {
    const fav = await prisma.favouriteRoute.create({
      data: {
        userId: passenger.id,
        name: 'Morning Office Commute',
        pickupAddress: '100 Feet Rd, Indiranagar, Bengaluru',
        pickupLat: 12.9784,
        pickupLng: 77.6408,
        dropAddress: 'Outer Ring Rd, Nagavara, Bengaluru',
        dropLat: 13.0458,
        dropLng: 77.6203,
        preferredCategory: VehicleCategory.EV,
        targetMaxFare: 260,
        priceAlertEnabled: true,
        lastBestFare: 245,
      },
    });

    await prisma.priceAlert.create({
      data: {
        userId: passenger.id,
        favouriteRouteId: fav.id,
        targetFare: 260,
        currentBestFare: 245,
        providerCode: ProviderCode.OLA,
        isTriggered: true,
        consentGiven: true,
        triggeredAt: new Date(),
      },
    });
  }

  const existingTicket = await prisma.supportTicket.count({ where: { userId: passenger.id } });
  if (existingTicket === 0) {
    await prisma.supportTicket.create({
      data: {
        ticketCode: 'SUP-9042',
        userId: passenger.id,
        category: TicketCategory.GENERAL,
        subject: 'Question about Namma Yatri zero-commission pricing',
        description: 'Wanted to confirm whether the booking fee is INR 0 for Namma Yatri autos.',
        status: TicketStatus.RESOLVED,
        adminReply: 'Yes! Namma Yatri charges zero commission in our comparison breakdown.',
      },
    });
  }

  const existingNotif = await prisma.notification.count({ where: { userId: passenger.id } });
  if (existingNotif === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: passenger.id,
          title: 'Price Drop Alert: Morning Office Commute',
          message: 'Ola Electric Cab dropped to INR 245 (below your INR 260 target).',
          type: NotificationType.PRICE_ALERT,
          link: '/compare',
        },
        {
          userId: passenger.id,
          title: 'Welcome to RideSync Demo Mode',
          message: 'Compare Uber, Ola, Rapido, and Namma Yatri across Bengaluru with code RIDESYNC50.',
          type: NotificationType.PROMO,
          link: '/offers',
        },
      ],
    });
  }

  await prisma.adminLog.create({
    data: {
      adminId: admin.id,
      action: 'SEED_DATABASE',
      entityType: 'SYSTEM',
      details: { mode: 'DEMO', city: 'Bengaluru' },
    },
  });

  console.log('[RideSync Seed] Database seeded successfully!');
}

if (require.main === module) {
  runSeed()
    .catch((e) => {
      console.error('[RideSync Seed Error]', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
