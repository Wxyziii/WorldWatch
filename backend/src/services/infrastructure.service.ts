import { dbPool } from "../config/database";
import type { BoundingBox } from "../types/aircraft.types";
import type {
  Airport,
  DataCenter,
  InfrastructureQueryOptions,
  InfrastructureSearchItem,
  PowerPlant,
  Railway,
  Seaport,
  UnderseaCable,
} from "../types/infrastructure.types";

function parseBounds(bounds?: BoundingBox): BoundingBox {
  if (bounds) {
    return bounds;
  }
  return { lamin: -90, lomin: -180, lamax: 90, lomax: 180 };
}

function sanitizeLimit(limit: number | undefined, fallback: number, max = 1000): number {
  if (!Number.isFinite(limit)) {
    return fallback;
  }
  return Math.max(1, Math.min(max, Number(limit)));
}

export class InfrastructureService {
  private getAirportSizeFilter(zoom: number): string[] {
    if (zoom < 6) return ["major"];
    if (zoom < 9) return ["major", "regional"];
    return ["major", "regional", "small"];
  }

  private getSeaportSizeFilter(zoom: number): string[] {
    if (zoom < 6) return ["major"];
    if (zoom < 10) return ["major", "medium"];
    return ["major", "medium", "small"];
  }

  private getDataCenterSizeFilter(zoom: number): string[] {
    if (zoom < 8) return ["hyperscale"];
    if (zoom < 11) return ["hyperscale", "large"];
    if (zoom < 14) return ["hyperscale", "large", "medium"];
    return ["hyperscale", "large", "medium", "small"];
  }

  async getAirports(options: InfrastructureQueryOptions = {}): Promise<Airport[]> {
    const bounds = parseBounds(options.bounds);
    const zoom = Number(options.zoom ?? 0);
    const limit = sanitizeLimit(options.limit, 1000);
    const sizeFilter = this.getAirportSizeFilter(zoom);

    const result = await dbPool.query<Airport>(
      `
      SELECT
        id,
        name,
        iata_code AS "iataCode",
        icao_code AS "icaoCode",
        ST_Y(location::geometry) AS latitude,
        ST_X(location::geometry) AS longitude,
        elevation,
        type,
        size,
        city,
        country,
        timezone,
        runways
      FROM airports
      WHERE location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND size = ANY($5)
      ORDER BY
        CASE size WHEN 'major' THEN 0 WHEN 'regional' THEN 1 ELSE 2 END,
        name ASC
      LIMIT $6
      `,
      [bounds.lomin, bounds.lamin, bounds.lomax, bounds.lamax, sizeFilter, limit],
    );

    return result.rows;
  }

  async getSeaports(options: InfrastructureQueryOptions = {}): Promise<Seaport[]> {
    const bounds = parseBounds(options.bounds);
    const zoom = Number(options.zoom ?? 0);
    const limit = sanitizeLimit(options.limit, 700);
    const sizeFilter = this.getSeaportSizeFilter(zoom);

    const result = await dbPool.query<Seaport>(
      `
      SELECT
        id,
        name,
        unlocode,
        ST_Y(location::geometry) AS latitude,
        ST_X(location::geometry) AS longitude,
        type,
        size,
        country,
        harbor_size AS "harborSize",
        harbor_type AS "harborType",
        cargo_wharf AS "cargoWharf"
      FROM seaports
      WHERE location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND size = ANY($5)
      ORDER BY
        CASE size WHEN 'major' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
        name ASC
      LIMIT $6
      `,
      [bounds.lomin, bounds.lamin, bounds.lomax, bounds.lamax, sizeFilter, limit],
    );

    return result.rows;
  }

  async getPowerPlants(options: InfrastructureQueryOptions = {}): Promise<PowerPlant[]> {
    const bounds = parseBounds(options.bounds);
    const zoom = Number(options.zoom ?? 0);
    const limit = sanitizeLimit(options.limit, 700);

    let capacityClause = "capacity >= 0";
    if (zoom < 7) {
      capacityClause = "(type = 'nuclear')";
    } else if (zoom < 9) {
      capacityClause = "(capacity >= 1000 OR type = 'nuclear')";
    } else if (zoom < 12) {
      capacityClause = "(capacity >= 100)";
    }

    const result = await dbPool.query<PowerPlant>(
      `
      SELECT
        id,
        name,
        ST_Y(location::geometry) AS latitude,
        ST_X(location::geometry) AS longitude,
        type,
        capacity,
        fuel,
        secondary_fuel AS "secondaryFuel",
        commissioning_year AS "commissioningYear",
        country,
        owner,
        source
      FROM power_plants
      WHERE location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND ${capacityClause}
      ORDER BY capacity DESC NULLS LAST, name ASC
      LIMIT $5
      `,
      [bounds.lomin, bounds.lamin, bounds.lomax, bounds.lamax, limit],
    );

    return result.rows;
  }

  async getRailways(options: InfrastructureQueryOptions = {}): Promise<Railway[]> {
    const bounds = parseBounds(options.bounds);
    const zoom = Number(options.zoom ?? 0);
    const limit = sanitizeLimit(options.limit, 500);

    const typeFilter =
      zoom >= 11
        ? ["high_speed", "rail", "subway", "light_rail", "tram", "monorail", "funicular"]
        : zoom >= 9
          ? ["high_speed", "rail", "subway", "light_rail"]
          : zoom >= 7
            ? ["high_speed", "rail", "subway"]
            : ["high_speed", "rail"];

    const result = await dbPool.query<Railway>(
      `
      SELECT
        id,
        name,
        ST_AsGeoJSON(geometry::geometry)::json AS geometry,
        type,
        gauge,
        electrified,
        voltage,
        max_speed AS "maxSpeed",
        operator,
        country,
        length_km AS "lengthKm"
      FROM railways
      WHERE geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND type = ANY($5)
      LIMIT $6
      `,
      [bounds.lomin, bounds.lamin, bounds.lomax, bounds.lamax, typeFilter, limit],
    );

    return result.rows;
  }

  async getUnderseaCables(options: InfrastructureQueryOptions = {}): Promise<UnderseaCable[]> {
    const bounds = parseBounds(options.bounds);
    const zoom = Number(options.zoom ?? 0);
    const limit = sanitizeLimit(options.limit, 300);
    const minLength = zoom < 4 ? 5000 : 0;

    const result = await dbPool.query<UnderseaCable>(
      `
      SELECT
        id,
        name,
        ST_AsGeoJSON(geometry::geometry)::json AS geometry,
        length,
        owners,
        activation_year AS "activationYear",
        ready_for_service AS "readyForService",
        capacity,
        is_active AS "isActive",
        color,
        cable_id AS "cableId",
        landing_points AS "landingPoints",
        NULL::varchar AS country
      FROM undersea_cables
      WHERE geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND is_active = true
        AND COALESCE(length, 0) >= $5
      ORDER BY COALESCE(length, 0) DESC, name ASC
      LIMIT $6
      `,
      [bounds.lomin, bounds.lamin, bounds.lomax, bounds.lamax, minLength, limit],
    );

    return result.rows;
  }

  async getDataCenters(options: InfrastructureQueryOptions = {}): Promise<DataCenter[]> {
    const bounds = parseBounds(options.bounds);
    const zoom = Number(options.zoom ?? 0);
    const limit = sanitizeLimit(options.limit, 600);
    const sizeFilter = this.getDataCenterSizeFilter(zoom);

    const result = await dbPool.query<DataCenter>(
      `
      SELECT
        id,
        name,
        ST_Y(location::geometry) AS latitude,
        ST_X(location::geometry) AS longitude,
        operator,
        tier,
        size,
        total_capacity AS "totalCapacity",
        country,
        city,
        opened_year AS "openedYear"
      FROM data_centers
      WHERE location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND size = ANY($5)
      ORDER BY
        CASE size WHEN 'hyperscale' THEN 0 WHEN 'large' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        name ASC
      LIMIT $6
      `,
      [bounds.lomin, bounds.lamin, bounds.lomax, bounds.lamax, sizeFilter, limit],
    );

    return result.rows;
  }

  async searchInfrastructure(query: string, limit = 20): Promise<InfrastructureSearchItem[]> {
    const q = query.trim();
    if (!q) {
      return [];
    }

    const boundedLimit = sanitizeLimit(limit, 20, 100);
    const result = await dbPool.query<InfrastructureSearchItem>(
      `
      WITH q AS (SELECT LOWER($1::text) AS text_query),
      hits AS (
        SELECT
          id,
          name,
          'airport'::text AS type,
          country,
          ST_Y(location::geometry) AS latitude,
          ST_X(location::geometry) AS longitude,
          CASE
            WHEN LOWER(name) = (SELECT text_query FROM q) THEN 100
            WHEN LOWER(name) LIKE (SELECT text_query FROM q) || '%' THEN 75
            WHEN LOWER(name) LIKE '%' || (SELECT text_query FROM q) || '%' THEN 50
            ELSE 10
          END AS rank
        FROM airports
        WHERE LOWER(name) LIKE '%' || (SELECT text_query FROM q) || '%'

        UNION ALL

        SELECT
          id,
          name,
          'seaport'::text AS type,
          country,
          ST_Y(location::geometry) AS latitude,
          ST_X(location::geometry) AS longitude,
          CASE
            WHEN LOWER(name) = (SELECT text_query FROM q) THEN 100
            WHEN LOWER(name) LIKE (SELECT text_query FROM q) || '%' THEN 75
            WHEN LOWER(name) LIKE '%' || (SELECT text_query FROM q) || '%' THEN 50
            ELSE 10
          END AS rank
        FROM seaports
        WHERE LOWER(name) LIKE '%' || (SELECT text_query FROM q) || '%'

        UNION ALL

        SELECT
          id,
          COALESCE(name, id) AS name,
          'power_plant'::text AS type,
          country,
          ST_Y(location::geometry) AS latitude,
          ST_X(location::geometry) AS longitude,
          CASE
            WHEN LOWER(COALESCE(name, id)) = (SELECT text_query FROM q) THEN 100
            WHEN LOWER(COALESCE(name, id)) LIKE (SELECT text_query FROM q) || '%' THEN 75
            WHEN LOWER(COALESCE(name, id)) LIKE '%' || (SELECT text_query FROM q) || '%' THEN 50
            ELSE 10
          END AS rank
        FROM power_plants
        WHERE LOWER(COALESCE(name, id)) LIKE '%' || (SELECT text_query FROM q) || '%'

        UNION ALL

        SELECT
          id,
          name,
          'data_center'::text AS type,
          country,
          ST_Y(location::geometry) AS latitude,
          ST_X(location::geometry) AS longitude,
          CASE
            WHEN LOWER(name) = (SELECT text_query FROM q) THEN 100
            WHEN LOWER(name) LIKE (SELECT text_query FROM q) || '%' THEN 75
            WHEN LOWER(name) LIKE '%' || (SELECT text_query FROM q) || '%' THEN 50
            ELSE 10
          END AS rank
        FROM data_centers
        WHERE LOWER(name) LIKE '%' || (SELECT text_query FROM q) || '%'
      )
      SELECT id, name, type, country, latitude, longitude, rank
      FROM hits
      ORDER BY rank DESC, name ASC
      LIMIT $2
      `,
      [q, boundedLimit],
    );

    return result.rows;
  }
}

