process.env.NODE_ENV = 'test';
process.env.USE_EMBEDDED_POSTGRES = 'true';
process.env.EMBEDDED_PG_PORT = '54339';
process.env.DATABASE_URL =
  'postgresql://postgres:postgres@127.0.0.1:54339/postgres?sslmode=disable&connection_limit=1';
