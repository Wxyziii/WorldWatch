import { Pool } from "pg";

const sslEnabled = process.env.DB_SSL === "true";

export const dbPool = new Pool({
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.DB_NAME ?? "osint_globe",
  user: process.env.DB_USER ?? "postgres",
  password: process.env.DB_PASSWORD,
  max: Number(process.env.DB_POOL_MAX ?? 20),
  idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS ?? 30_000),
  connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS ?? 5_000),
  ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
});

export async function testPostGisConnection(): Promise<string> {
  const result = await dbPool.query<{ postgis_version: string }>(
    "SELECT PostGIS_Version() AS postgis_version",
  );
  return result.rows[0]?.postgis_version ?? "unknown";
}

