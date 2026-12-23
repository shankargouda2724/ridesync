import '../config/env';
import { prisma } from '../config/prisma';

async function main() {
  const [providers, locations, coupons, users] = await Promise.all([
    prisma.provider.count(),
    prisma.location.count(),
    prisma.coupon.count(),
    prisma.user.count(),
  ]);
  console.log(
    `[Supabase Check] Connected! Providers=${providers}, Locations=${locations}, Coupons=${coupons}, Users=${users}`
  );
}

main()
  .catch((err) => {
    console.error('[Supabase Check Error]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
