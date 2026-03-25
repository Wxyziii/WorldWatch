import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.BACKEND_PORT ?? 8080),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  opensky: {
    baseUrl: "https://opensky-network.org/api/states/all",
    username: process.env.OPENSKY_USERNAME,
    password: process.env.OPENSKY_PASSWORD,
  },
  updateIntervalMs: 10_000,
  broadcastIntervalMs: 5_000,
};
