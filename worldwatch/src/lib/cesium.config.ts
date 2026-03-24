import type { CameraPosition } from "@/types/globe.types";

export const CESIUM_ION_TOKEN = process.env.NEXT_PUBLIC_CESIUM_TOKEN ?? "";

export const DEFAULT_CAMERA_POSITION: CameraPosition = {
  latitude: 20,
  longitude: 0,
  altitude: 20_000_000,
  heading: 0,
  pitch: -90,
  roll: 0,
};

export const DEFAULT_FLY_TO_DURATION_SECONDS = 1.2;

