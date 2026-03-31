import path from "node:path";
import { readFileSync } from "node:fs";
import { dbPool, testPostGisConnection } from "../src/config/database";

async function main(): Promise<void> {
  const schemaPath = path.resolve(process.cwd(), "..", "infrastructure-schema.sql");
  const schemaSql = readFileSync(schemaPath, "utf8");

  const client = await dbPool.connect();
  try {
    const version = await testPostGisConnection();
    console.log(`Connected to PostGIS ${version}`);
    await client.query("BEGIN");
    await client.query(schemaSql);
    await client.query("COMMIT");
    console.log("Infrastructure schema initialized successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Failed to initialize infrastructure schema:", error);
    process.exitCode = 1;
  } finally {
    client.release();
    await dbPool.end();
  }
}

void main();

