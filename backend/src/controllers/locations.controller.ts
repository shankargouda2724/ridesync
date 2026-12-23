import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { calculateRoute, reverseGeocode, searchLocations } from '../services/location.service';

export async function search(req: Request, res: Response): Promise<void> {
  const q = (req.query.q as string) || '';
  const city = (req.query.city as string) || undefined;
  const results = await searchLocations(q, city);
  res.json({ locations: results });
}

export async function reverse(req: Request, res: Response): Promise<void> {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    res.status(400).json({ error: 'Valid lat and lng query parameters are required' });
    return;
  }
  const location = await reverseGeocode(lat, lng);
  res.json({ location });
}

export async function popular(req: Request, res: Response): Promise<void> {
  const city = (req.query.city as string) || 'Bengaluru';
  const locations = await prisma.location.findMany({
    where: {
      ...(city !== 'All' ? { city: { equals: city, mode: 'insensitive' } } : {}),
      isPopular: true,
    },
    orderBy: { searchCount: 'desc' },
    take: 10,
  });
  res.json({ city, locations });
}

export async function route(req: Request, res: Response): Promise<void> {
  const { points } = req.body as { points: Array<{ lat: number; lng: number }> };
  const routeData = await calculateRoute(points);
  res.json(routeData);
}
