import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_MODE: z.enum(['DEMO', 'LIVE']).default('DEMO'),
  PORT: z.coerce.number().default(5000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  USE_EMBEDDED_POSTGRES: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  EMBEDDED_PG_PORT: z.coerce.number().default(54329),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@127.0.0.1:54329/postgres?sslmode=disable'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('ridesync_dev_access_secret_change_in_production_32chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('ridesync_dev_refresh_secret_change_in_production_32chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  SUPABASE_URL: z.string().optional().default(process.env.VITE_SUPABASE_URL || ''),
  SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .optional()
    .default(process.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  NOMINATIM_BASE_URL: z.string().default('https://nominatim.openstreetmap.org'),
  OSRM_BASE_URL: z.string().default('https://router.project-osrm.org'),
  MAP_USER_AGENT: z.string().default('RideSync/1.0 (https://ridesync.example)'),
  UBER_CLIENT_ID: z.string().optional().default(''),
  UBER_CLIENT_SECRET: z.string().optional().default(''),
  UBER_SERVER_TOKEN: z.string().optional().default(''),
  OLA_API_KEY: z.string().optional().default(''),
  OLA_CLIENT_ID: z.string().optional().default(''),
  OLA_CLIENT_SECRET: z.string().optional().default(''),
  RAPIDO_PARTNER_API_KEY: z.string().optional().default(''),
  NAMMA_YATRI_BECKN_BAP_ID: z.string().optional().default(''),
  NAMMA_YATRI_API_KEY: z.string().optional().default(''),
});

export const env = envSchema.parse(process.env);
