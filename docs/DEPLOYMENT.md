# RideSync — Deployment Guide

## 1. PostgreSQL Database (Neon or Supabase)
1. Create a PostgreSQL 16 database on **Neon** or **Supabase**.
2. Copy the connection string into `DATABASE_URL` and set `USE_EMBEDDED_POSTGRES=false`.
3. Run migrations and seed:
   ```bash
   cd backend
   npx prisma migrate deploy
   npm run db:seed
   ```

## 2. Backend Deployment (Render or Railway)
- **Root Directory**: `backend`
- **Build Command**: `npm install && npx prisma generate && npm run build`
- **Start Command**: `npx prisma migrate deploy && npm start`
- **Environment Variables**:
  - `NODE_ENV=production`
  - `APP_MODE=DEMO` (or `LIVE` with official keys)
  - `USE_EMBEDDED_POSTGRES=false`
  - `DATABASE_URL=<Neon/Supabase URL>`
  - `FRONTEND_URL=https://your-ridesync-app.vercel.app`
  - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (strong 32+ char secrets)

## 3. Frontend Deployment (Vercel)
- **Root Directory**: `frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variables**:
  - `VITE_API_URL=https://your-ridesync-api.onrender.com/api`
  - `VITE_SOCKET_URL=https://your-ridesync-api.onrender.com`

## 4. Docker Compose (Self-Hosted)
```bash
docker compose up --build -d
```
Spins up PostgreSQL 16, Express + Socket.IO API (`:5000`), and Nginx-served React frontend (`:5173`).
