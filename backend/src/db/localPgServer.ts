import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

let pgInstance: PGlite | null = null;
let socketServer: PGLiteSocketServer | null = null;

export function getPgInstance(): PGlite | null {
  return pgInstance;
}

export async function startEmbeddedPostgres(dataDir?: string): Promise<PGLiteSocketServer> {
  if (socketServer) return socketServer;

  const dir = dataDir ?? path.resolve(__dirname, '../../.pgdata');
  if (dir !== 'memory://' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  pgInstance = dir === 'memory://' ? new PGlite() : new PGlite(dir);
  await pgInstance.waitReady;

  socketServer = new PGLiteSocketServer({
    db: pgInstance,
    host: '127.0.0.1',
    port: env.EMBEDDED_PG_PORT,
  });

  await socketServer.start();
  console.log(
    `[RideSync DB] Embedded PostgreSQL (PGlite) listening on 127.0.0.1:${env.EMBEDDED_PG_PORT}`
  );
  return socketServer;
}

export async function stopEmbeddedPostgres(): Promise<void> {
  if (socketServer) {
    await socketServer.stop();
    socketServer = null;
  }
  if (pgInstance) {
    await pgInstance.close();
    pgInstance = null;
  }
}

if (require.main === module) {
  startEmbeddedPostgres()
    .then(() => {
      console.log('[RideSync DB] Standalone embedded PostgreSQL running. Press Ctrl+C to stop.');
    })
    .catch((err) => {
      console.error('[RideSync DB] Failed to start embedded PostgreSQL:', err);
      process.exit(1);
    });

  process.on('SIGINT', async () => {
    await stopEmbeddedPostgres();
    process.exit(0);
  });
}
