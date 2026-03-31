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

interface PowerPlantCsvRow {
  gppd_idnr?: string;
  name?: string;
  country?: string;
  primary_fuel?: string;
  other_fuel1?: string;
  capacity_mw?: string;
  latitude?: string;
  longitude?: string;
  commissioning_year?: string;
  owner?: string;
  source?: string;
}

const DEFAULT_POWER_PLANTS_URL =
  "https://raw.githubusercontent.com/wri/global-power-plant-database/master/source_databases_csv/database_global.csv";

function normalizePlantType(primaryFuel: string | null): string {
  const fuel = (primaryFuel ?? "").toLowerCase();
  if (fuel.includes("nuclear")) return "nuclear";
  if (fuel.includes("coal")) return "coal";
  if (fuel.includes("gas")) return "gas";
  if (fuel.includes("hydro")) return "hydro";
  if (fuel.includes("wind")) return "wind";
  if (fuel.includes("solar")) return "solar";
  if (fuel.includes("geothermal")) return "geothermal";
  if (fuel.includes("biomass")) return "biomass";
  if (fuel.includes("oil")) return "oil";
  return "other";
}

function loadCsv(filePath: string): PowerPlantCsvRow[] {
  const content = readFileSync(filePath, "utf8");
  return parse(content, { columns: true, skip_empty_lines: true, trim: true }) as PowerPlantCsvRow[];
}

async function ensurePowerPlantsCsv(dataDir: string): Promise<string> {
  const envPath = process.env.POWER_PLANTS_CSV_PATH;
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  const localPath = path.join(dataDir, "power_plants.csv");
  if (!existsSync(localPath)) {
    const url = process.env.POWER_PLANTS_CSV_URL ?? DEFAULT_POWER_PLANTS_URL;
    console.log(`Downloading power plants CSV from ${url}`);
    await downloadToFile(url, localPath);
  }
  return localPath;
}

export async function importPowerPlants(): Promise<ImportStats> {
  const dataDir = ensureDataDir();
  const csvPath = await ensurePowerPlantsCsv(dataDir);
  const rows = loadCsv(csvPath);
  const stats: ImportStats = { fetched: rows.length, inserted: 0, updated: 0, skipped: 0 };

  const client = await dbPool.connect();
  try {
    for (const row of rows) {
      const id = toNullableString(row.gppd_idnr);
      const lat = toNullableNumber(row.latitude);
      const lon = toNullableNumber(row.longitude);
      if (!id || lat === null || lon === null) {
        stats.skipped += 1;
        continue;
      }

      const primaryFuel = toNullableString(row.primary_fuel);
      const result = await client.query<{ inserted: boolean }>(
        `
        INSERT INTO power_plants (
          id, name, location, type, capacity, fuel, secondary_fuel, commissioning_year, country, owner, source, updated_at
        )
        VALUES (
          $1, $2,
          ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography,
          $5, $6, $7, $8, $9, $10, $11, $12, NOW()
        )
        ON CONFLICT (id) DO UPDATE
        SET
          name = EXCLUDED.name,
          location = EXCLUDED.location,
          type = EXCLUDED.type,
          capacity = EXCLUDED.capacity,
          fuel = EXCLUDED.fuel,
          secondary_fuel = EXCLUDED.secondary_fuel,
          commissioning_year = EXCLUDED.commissioning_year,
          country = EXCLUDED.country,
          owner = EXCLUDED.owner,
          source = EXCLUDED.source,
          updated_at = NOW()
        RETURNING (xmax = 0) AS inserted
        `,
        [
          id,
          toNullableString(row.name),
          lon,
          lat,
          normalizePlantType(primaryFuel),
          toNullableNumber(row.capacity_mw),
          primaryFuel,
          toNullableString(row.other_fuel1),
          toNullableNumber(row.commissioning_year),
          toNullableString(row.country),
          toNullableString(row.owner),
          toNullableString(row.source),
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
    `Power plants import completed. fetched=${stats.fetched} inserted=${stats.inserted} updated=${stats.updated} skipped=${stats.skipped}`,
  );
  return stats;
}

if (require.main === module) {
  void importPowerPlants()
    .catch((error) => {
      console.error("importPowerPlants failed:", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await dbPool.end();
    });
}

