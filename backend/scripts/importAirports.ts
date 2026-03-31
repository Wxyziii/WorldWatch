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

interface AirportCsvRow {
  id?: string;
  ident?: string;
  type?: string;
  name?: string;
  latitude_deg?: string;
  longitude_deg?: string;
  elevation_ft?: string;
  iso_country?: string;
  municipality?: string;
  iata_code?: string;
  gps_code?: string;
  tz?: string;
}

interface RunwayCsvRow {
  airport_ref?: string;
  airport_ident?: string;
  length_ft?: string;
  width_ft?: string;
  surface?: string;
  lighted?: string;
  closed?: string;
}

const AIRPORTS_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv";
const RUNWAYS_URL = "https://davidmegginson.github.io/ourairports-data/runways.csv";

function categorizeAirportSize(type: string | null): "major" | "regional" | "small" {
  if (type === "large_airport") return "major";
  if (type === "medium_airport") return "regional";
  return "small";
}

function toRunwayObject(row: RunwayCsvRow): Record<string, unknown> {
  return {
    length_ft: toNullableNumber(row.length_ft),
    width_ft: toNullableNumber(row.width_ft),
    surface: toNullableString(row.surface),
    lighted: row.lighted === "1",
    closed: row.closed === "1",
  };
}

function loadCsv<T>(filePath: string): T[] {
  const content = readFileSync(filePath, "utf8");
  return parse(content, { columns: true, skip_empty_lines: true, trim: true }) as T[];
}

async function ensureAirportsCsv(dataDir: string): Promise<string> {
  const envPath = process.env.AIRPORTS_CSV_PATH;
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  const localPath = path.join(dataDir, "airports.csv");
  if (!existsSync(localPath)) {
    console.log(`Downloading airports.csv from ${AIRPORTS_URL}`);
    await downloadToFile(AIRPORTS_URL, localPath);
  }
  return localPath;
}

async function ensureRunwaysCsv(dataDir: string): Promise<string> {
  const envPath = process.env.RUNWAYS_CSV_PATH;
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  const localPath = path.join(dataDir, "runways.csv");
  if (!existsSync(localPath)) {
    console.log(`Downloading runways.csv from ${RUNWAYS_URL}`);
    await downloadToFile(RUNWAYS_URL, localPath);
  }
  return localPath;
}

export async function importAirports(): Promise<ImportStats> {
  const dataDir = ensureDataDir();
  const airportsPath = await ensureAirportsCsv(dataDir);
  const runwaysPath = await ensureRunwaysCsv(dataDir);

  const airports = loadCsv<AirportCsvRow>(airportsPath);
  const runways = loadCsv<RunwayCsvRow>(runwaysPath);

  const runwaysByAirportId = new Map<string, Record<string, unknown>[]>();
  const runwaysByAirportIdent = new Map<string, Record<string, unknown>[]>();

  for (const runway of runways) {
    const runwayObj = toRunwayObject(runway);
    const airportRef = toNullableString(runway.airport_ref);
    const airportIdent = toNullableString(runway.airport_ident);
    if (airportRef) {
      const list = runwaysByAirportId.get(airportRef) ?? [];
      list.push(runwayObj);
      runwaysByAirportId.set(airportRef, list);
    }
    if (airportIdent) {
      const list = runwaysByAirportIdent.get(airportIdent) ?? [];
      list.push(runwayObj);
      runwaysByAirportIdent.set(airportIdent, list);
    }
  }

  const stats: ImportStats = { fetched: airports.length, inserted: 0, updated: 0, skipped: 0 };
  const client = await dbPool.connect();

  try {
    for (const row of airports) {
      const id = toNullableString(row.id);
      const type = toNullableString(row.type);
      const name = toNullableString(row.name);
      const lat = toNullableNumber(row.latitude_deg);
      const lon = toNullableNumber(row.longitude_deg);

      if (!id || !name || lat === null || lon === null || type === "closed") {
        stats.skipped += 1;
        continue;
      }

      const ident = toNullableString(row.ident);
      const runwaysForAirport = runwaysByAirportId.get(id) ?? (ident ? runwaysByAirportIdent.get(ident) : undefined) ?? [];
      const size = categorizeAirportSize(type);

      const result = await client.query<{ inserted: boolean }>(
        `
        INSERT INTO airports (
          id,
          name,
          iata_code,
          icao_code,
          location,
          elevation,
          type,
          size,
          city,
          country,
          timezone,
          runways,
          updated_at
        )
        VALUES (
          $1, $2, $3, $4,
          ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography,
          $7, $8, $9, $10, $11, $12, $13::jsonb, NOW()
        )
        ON CONFLICT (id) DO UPDATE
        SET
          name = EXCLUDED.name,
          iata_code = EXCLUDED.iata_code,
          icao_code = EXCLUDED.icao_code,
          location = EXCLUDED.location,
          elevation = EXCLUDED.elevation,
          type = EXCLUDED.type,
          size = EXCLUDED.size,
          city = EXCLUDED.city,
          country = EXCLUDED.country,
          timezone = EXCLUDED.timezone,
          runways = EXCLUDED.runways,
          updated_at = NOW()
        RETURNING (xmax = 0) AS inserted
        `,
        [
          id,
          name,
          toNullableString(row.iata_code),
          toNullableString(row.gps_code),
          lon,
          lat,
          (() => {
            const elevationFt = toNullableNumber(row.elevation_ft);
            return elevationFt === null ? null : elevationFt * 0.3048;
          })(),
          type,
          size,
          toNullableString(row.municipality),
          toNullableString(row.iso_country),
          toNullableString(row.tz),
          JSON.stringify(runwaysForAirport),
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
    `Airports import completed. fetched=${stats.fetched} inserted=${stats.inserted} updated=${stats.updated} skipped=${stats.skipped}`,
  );
  return stats;
}

if (require.main === module) {
  void importAirports()
    .catch((error) => {
      console.error("importAirports failed:", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await dbPool.end();
    });
}

