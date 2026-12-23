import { Request, Response } from 'express';
import { DiscountType, ProviderCode, VehicleCategory } from '@prisma/client';
import { prisma } from '../config/prisma';
import { getActiveAppMode, getAllProviderHealth } from '../providers/orchestrator';

export async function listProviders(_req: Request, res: Response): Promise<void> {
  const mode = await getActiveAppMode();
  const providers = await prisma.provider.findMany({
    include: { capabilities: { orderBy: { baseFare: 'asc' } } },
    orderBy: { name: 'asc' },
  });
  res.json({ mode, providers });
}

export async function providerHealth(_req: Request, res: Response): Promise<void> {
  const health = await getAllProviderHealth();
  res.json({ providers: health, timestamp: new Date().toISOString() });
}

export async function listCoupons(_req: Request, res: Response): Promise<void> {
  const coupons = await prisma.coupon.findMany({
    where: { isActive: true, validUntil: { gt: new Date() } },
    orderBy: { discountValue: 'desc' },
  });
  res.json({ coupons });
}

export async function validateCoupon(req: Request, res: Response): Promise<void> {
  const { code, fare, providerCode, vehicleCategory } = req.body as {
    code: string;
    fare: number;
    providerCode?: ProviderCode;
    vehicleCategory?: VehicleCategory;
  };

  const coupon = await prisma.coupon.findUnique({ where: { code: code.toUpperCase() } });
  if (!coupon || !coupon.isActive || coupon.validUntil <= new Date()) {
    res.status(404).json({ error: 'Promo code is invalid or expired' });
    return;
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    res.status(400).json({ error: 'Promo code redemption limit reached' });
    return;
  }
  if (fare < coupon.minFare) {
    res.status(400).json({ error: `Minimum fare of INR ${coupon.minFare} required for this promo` });
    return;
  }
  if (coupon.providerCode && providerCode && coupon.providerCode !== providerCode) {
    res.status(400).json({ error: `Coupon valid only for ${coupon.providerCode}` });
    return;
  }
  if (coupon.vehicleCategory && vehicleCategory && coupon.vehicleCategory !== vehicleCategory) {
    res.status(400).json({ error: `Coupon valid only for ${coupon.vehicleCategory} rides` });
    return;
  }

  let discount =
    coupon.discountType === DiscountType.FLAT
      ? coupon.discountValue
      : Math.round((fare * coupon.discountValue) / 100);
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);

  res.json({
    valid: true,
    coupon,
    discountAmount: discount,
    finalFare: Math.max(20, Math.round(fare - discount)),
  });
}
