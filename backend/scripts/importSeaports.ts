import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { dbPool } from "../src/config/database";
import {
  type ImportStats,
  downloadToFile,
  ensureDataDir,
  toNullableNumber,
  toNullableString,
} from "./shared";

interface SeaportCsvRow {
  id?: string;
  name?: string;
  unlocode?: string;
  latitude?: string;
  longitude?: string;
  type?: string;
  size?: string;
  country?: string;
  harbor_size?: string;
  harbor_type?: string;
  cargo_wharf?: string;
}

const DEFAULT_SEAPORTS_URL =
  "https://raw.githubusercontent.com/GlobalFishingWatch/port-vis/master/data/ports.csv";

function normalizeSeaportSize(value: string | null): "major" | "medium" | "small" {
  const normalized = (value ?? "").toLowerCase();
  if (normalized.includes("major") || normalized.includes("large")) return "major";
  if (normalized.includes("medium")) return "medium";
  return "small";
}

function toBooleanFromLoose(value: string | null): boolean | null {
  if (!value) return null;
  const v = value.toLowerCase();
  if (["1", "true", "yes", "y"].includes(v)) return true;
  if (["0", "false", "no", "n"].includes(v)) return false;
  return null;
}

function loadCsv(filePath: string): SeaportCsvRow[] {
  const content = readFileSync(filePath, "utf8");
  return parse(content, { columns: true, skip_empty_lines: true, trim: true }) as SeaportCsvRow[];
}

async function ensureSeaportsCsv(dataDir: string): Promise<string> {
  const envPath = process.env.SEAPORTS_CSV_PATH;
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  const localPath = path.join(dataDir, "seaports.csv");
  if (!existsSync(localPath)) {
    const url = process.env.SEAPORTS_CSV_URL ?? DEFAULT_SEAPORTS_URL;
    console.log(`Downloading seaports CSV from ${url}`);
    await downloadToFile(url, localPath);
  }
  return localPath;
}

export async function importSeaports(): Promise<ImportStats> {
  const dataDir = ensureDataDir();
  const seaportsPath = await ensureSeaportsCsv(dataDir);
  const rows = loadCsv(seaportsPath);
  const stats: ImportStats = { fetched: rows.length, inserted: 0, updated: 0, skipped: 0 };

  const client = await dbPool.connect();
  try {
    for (const row of rows) {
      const name = toNullableString(row.name);
      const lat = toNullableNumber(row.latitude);
      const lon = toNullableNumber(row.longitude);
      if (!name || lat === null || lon === null) {
        stats.skipped += 1;
        continue;
      }

      const id = toNullableString(row.id) ?? `port-${Math.abs(hashCode(`${name}-${lat}-${lon}`))}`;
      const size = normalizeSeaportSize(toNullableString(row.size));
      const type = toNullableString(row.type) ?? "seaport";

      const result = await client.query<{ inserted: boolean }>(
        `
        INSERT INTO seaports (
          id, name, unlocode, location, type, size, country, harbor_size, harbor_type, cargo_wharf, updated_at
        )
        VALUES (
          $1, $2, $3,
          ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
          $6, $7, $8, $9, $10, $11, NOW()
        )
        ON CONFLICT (id) DO UPDATE
        SET
          name = EXCLUDED.name,
          unlocode = EXCLUDED.unlocode,
          location = EXCLUDED.location,
          type = EXCLUDED.type,
          size = EXCLUDED.size,
          country = EXCLUDED.country,
          harbor_size = EXCLUDED.harbor_size,
          harbor_type = EXCLUDED.harbor_type,
          cargo_wharf = EXCLUDED.cargo_wharf,
          updated_at = NOW()
        RETURNING (xmax = 0) AS inserted
        `,
        [
          id,
          name,
          toNullableString(row.unlocode),
          lon,
          lat,
          type,
          size,
          toNullableString(row.country),
          toNullableString(row.harbor_size),
          toNullableString(row.harbor_type),
          toBooleanFromLoose(toNullableString(row.cargo_wharf)),
        ],
      );

      if (result.rows[0]?.inserted) {
        stats.inserted += 1;
      } else {
        stats.updated += 1;
      }
    }
  } finally {
    client.release();
  }

  console.log(
    `Seaports import completed. fetched=${stats.fetched} inserted=${stats.inserted} updated=${stats.updated} skipped=${stats.skipped}`,
  );
  return stats;
}

function hashCode(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

if (require.main === module) {
  void importSeaports()
    .catch((error) => {
      console.error("importSeaports failed:", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await dbPool.end();
    });
}

