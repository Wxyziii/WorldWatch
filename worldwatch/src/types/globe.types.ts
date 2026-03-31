import type * as Cesium from "cesium";

export interface CameraPosition {
  longitude: number;
  latitude: number;
  altitude: number;
  heading?: number;
  pitch?: number;
  roll?: number;
}

export interface CameraTarget {
  destination: CameraPosition;
  duration?: number;
}

export interface SelectedEntity {
  id: string;
  name?: string;
  type?: string;
  description?: string;
  properties?: Record<string, string | number | boolean | null>;
  category?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
    altitude?: number;
  };
}

export interface PickedCoordinate {
  latitude: number;
  longitude: number;
  altitude: number;
  cartesian: Cesium.Cartesian3;
}

export type MarkerPrimitiveType = "point" | "billboard" | "label";

export interface MarkerDefinition {
  id: string;
  type: MarkerPrimitiveType;
  latitude: number;
  longitude: number;
  altitude?: number;
  color?: string;
  iconUrl?: string;
  text?: string;
  description?: string;
  show?: boolean;
}

