import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { runSeed } from './seedData';
import { getPgInstance, startEmbeddedPostgres } from './localPgServer';

export async function bootstrapDatabase(dataDir?: string): Promise<void> {
  if (env.USE_EMBEDDED_POSTGRES || dataDir === 'memory://') {
    await startEmbeddedPostgres(dataDir);
    const pg = getPgInstance();
    if (pg) {
      const check = await pg.query<{ exists: string | null }>(
        `SELECT to_regclass('public.users') AS exists;`
      );
      if (!check.rows[0]?.exists) {
        const migrationPath = path.resolve(
          __dirname,
          '../../prisma/migrations/0001_init/migration.sql'
        );
        const sql = fs.readFileSync(migrationPath, 'utf8').replace(/^\uFEFF/, '');
        await pg.exec(sql);
        console.log('[RideSync DB] Applied initial PostgreSQL migration.');
      }
    }
  }

  if (env.APP_MODE === 'DEMO' || env.USE_EMBEDDED_POSTGRES) {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      await runSeed();
    }
  }
}
