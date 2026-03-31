import dotenv from "dotenv";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

dotenv.config();

interface CredentialFile {
  clientId?: string;
  clientSecret?: string;
  OPENSKY_CLIENT_ID?: string;
  OPENSKY_CLIENT_SECRET?: string;
  aisstreamApiKey?: string;
  AISSTREAM_API_KEY?: string;
  jwtSecret?: string;
  JWT_SECRET?: string;
  jwtRefreshSecret?: string;
  JWT_REFRESH_SECRET?: string;
}

function loadCredentialsFromFile(): {
  openSkyClientId?: string;
  openSkyClientSecret?: string;
  aisStreamApiKey?: string;
  jwtSecret?: string;
  jwtRefreshSecret?: string;
} {
  const configuredPath = process.env.OPENSKY_CREDENTIALS_FILE;
  const candidates = [
    configuredPath,
    path.resolve(process.cwd(), "credentials.json"),
    path.resolve(process.cwd(), "..", "credentials.json"),
    path.resolve(__dirname, "..", "..", "..", "credentials.json"),
  ].filter((candidate): candidate is string => typeof candidate === "string" && candidate.length > 0);

  for (const candidate of candidates) {
    if (!existsSync(candidate)) {
      continue;
    }

    const parsed = JSON.parse(readFileSync(candidate, "utf8")) as CredentialFile;
    return {
      openSkyClientId: parsed.clientId ?? parsed.OPENSKY_CLIENT_ID,
      openSkyClientSecret: parsed.clientSecret ?? parsed.OPENSKY_CLIENT_SECRET,
      aisStreamApiKey: parsed.aisstreamApiKey ?? parsed.AISSTREAM_API_KEY,
      jwtSecret: parsed.jwtSecret ?? parsed.JWT_SECRET,
      jwtRefreshSecret: parsed.jwtRefreshSecret ?? parsed.JWT_REFRESH_SECRET,
    };
  }

  return {};
}

const fileCredentials = loadCredentialsFromFile();
const aisBoundingBoxEnv = process.env.AISSTREAM_BOUNDING_BOX;
const aisBoundingBox = aisBoundingBoxEnv
  ? aisBoundingBoxEnv.split(",").map((part) => Number(part.trim()))
  : null;

function getAisBoundingBoxes(): Array<[[number, number], [number, number]]> {
  if (aisBoundingBox && aisBoundingBox.length === 4 && aisBoundingBox.every((value) => Number.isFinite(value))) {
    const [lamin, lomin, lamax, lomax] = aisBoundingBox;
    return [[[lamin, lomin], [lamax, lomax]]];
  }

  return [[[-90, -180], [90, 180]]];
}

export const config = {
  port: Number(process.env.BACKEND_PORT ?? 8080),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  corsOrigins: (process.env.CORS_ORIGIN ?? "*")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0),
  auth: {
    jwtSecret:
      process.env.JWT_SECRET ??
      fileCredentials.jwtSecret ??
      "dev-jwt-secret-change-me-please-minimum-32-chars",
    jwtRefreshSecret:
      process.env.JWT_REFRESH_SECRET ??
      fileCredentials.jwtRefreshSecret ??
      "dev-refresh-secret-change-me-please-min-32",
    accessTokenExpiresInMinutes: Number(process.env.ACCESS_TOKEN_EXPIRES_MINUTES ?? 15),
    refreshTokenExpiresInDays: Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS ?? 7),
  },
  opensky: {
    baseUrl: "https://opensky-network.org/api/states/all",
    oauthTokenUrl:
      "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token",
    clientId: process.env.OPENSKY_CLIENT_ID ?? fileCredentials.openSkyClientId,
    clientSecret: process.env.OPENSKY_CLIENT_SECRET ?? fileCredentials.openSkyClientSecret,
    username: process.env.OPENSKY_USERNAME,
    password: process.env.OPENSKY_PASSWORD,
  },
  aisstream: {
    wsUrl: "wss://stream.aisstream.io/v0/stream",
    apiKey: process.env.AISSTREAM_API_KEY ?? fileCredentials.aisStreamApiKey,
    boundingBoxes: getAisBoundingBoxes(),
    cleanupIntervalMs: 60_000,
    broadcastIntervalMs: 10_000,
  },
  updateIntervalMs: 60_000,
  broadcastIntervalMs: 5_000,
};
