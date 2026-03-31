import path from "node:path";
import { mkdirSync } from "node:fs";
import axios from "axios";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { dbPool } from "../src/config/database";

export interface ImportStats {
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
}

export function ensureDataDir(): string {
  const dataDir = path.resolve(process.cwd(), "data");
  mkdirSync(dataDir, { recursive: true });
  return dataDir;
}

export async function downloadToFile(url: string, outputPath: string): Promise<void> {
  const response = await axios.get(url, { responseType: "stream", timeout: 60_000 });
  await pipeline(response.data, createWriteStream(outputPath));
}

export function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toNullableString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const str = String(value).trim();
  return str.length > 0 ? str : null;
}

export async function truncateTable(table: string): Promise<void> {
  await dbPool.query(`TRUNCATE TABLE ${table} RESTART IDENTITY`);
}

export async function closeDbPool(): Promise<void> {
  await dbPool.end();
}

