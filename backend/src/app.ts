import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerDocument } from './config/swagger';
import { errorHandler } from './middleware/error.middleware';
import { generalApiLimiter } from './middleware/rateLimit.middleware';
import adminRoutes from './routes/admin.routes';
import authRoutes from './routes/auth.routes';
import driverRoutes from './routes/driver.routes';
import locationsRoutes from './routes/locations.routes';
import paymentsRoutes from './routes/payments.routes';
import providersRoutes from './routes/providers.routes';
import ridesRoutes from './routes/rides.routes';
import supportRoutes from './routes/support.routes';
import usersRoutes from './routes/users.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (
          !origin ||
          origin === env.FRONTEND_URL ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          origin.endsWith('.vercel.app')
        ) {
          return cb(null, true);
        }
        return cb(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', generalApiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'RideSync API',
      mode: env.APP_MODE,
      timestamp: new Date().toISOString(),
    });
  });

  if (process.env.VERCEL) {
    app.get('/api/docs', (_req, res) => {
      res.type('html').send(`<!doctype html><html><head><title>RideSync API Docs</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"/></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/api/docs.json',dom_id:'#swagger-ui'});</script></body></html>`);
    });
  } else {
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  }
  app.get('/api/docs.json', (_req, res) => res.json(swaggerDocument));

  app.use('/api/auth', authRoutes);
  app.use('/api/rides', ridesRoutes);
  app.use('/api/providers', providersRoutes);
  app.use('/api/locations', locationsRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/driver', driverRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/support', supportRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Serve built frontend SPA when available (single-port local production mode)
  if (!process.env.VERCEL) {
    const frontendDist = path.resolve(__dirname, '../../frontend/dist');
    const indexHtml = path.join(frontendDist, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(frontendDist));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtml);
      });
    }
  }

  app.use(errorHandler);

  return app;
}
