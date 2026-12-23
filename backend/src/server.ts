import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { bootstrapDatabase } from './db/bootstrapDb';
import { stopEmbeddedPostgres } from './db/localPgServer';
import { registerSocketServer } from './services/simulation.service';

async function main() {
  await bootstrapDatabase();

  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: [env.FRONTEND_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    },
  });

  registerSocketServer(io);

  server.listen(env.PORT, () => {
    console.log(`[RideSync API] Server running on http://localhost:${env.PORT}`);
    console.log(`[RideSync API] Swagger docs available at http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async () => {
    console.log('[RideSync API] Shutting down gracefully...');
    server.close();
    await prisma.$disconnect();
    await stopEmbeddedPostgres();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[RideSync API] Fatal startup error:', err);
  process.exit(1);
});
