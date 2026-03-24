import type * as Cesium from "cesium";
import type {
  MarkerDefinition,
  PickedCoordinate,
} from "@/types/globe.types";

export function pickCoordinateFromCanvas(
  viewer: Cesium.Viewer,
  pixel: Cesium.Cartesian2,
): PickedCoordinate | null {
  const CesiumRef = window.Cesium as typeof Cesium | undefined;
  if (!CesiumRef) return null;

  const scene = viewer.scene;
  const ellipsoid = scene.globe.ellipsoid;
  const cartesian =
    scene.pickPosition(pixel) ??
    viewer.camera.pickEllipsoid(pixel, ellipsoid) ??
    null;

  if (!cartesian) return null;

  const cartographic = ellipsoid.cartesianToCartographic(cartesian);
  return {
    latitude: CesiumRef.Math.toDegrees(cartographic.latitude),
    longitude: CesiumRef.Math.toDegrees(cartographic.longitude),
    altitude: cartographic.height,
    cartesian,
  };
}

export function cameraPositionFromViewer(viewer: Cesium.Viewer) {
  const CesiumRef = window.Cesium as typeof Cesium | undefined;
  if (!CesiumRef) {
    return {
      latitude: 0,
      longitude: 0,
      altitude: 0,
      heading: 0,
      pitch: 0,
      roll: 0,
    };
  }

  const cartographic = CesiumRef.Cartographic.fromCartesian(viewer.camera.positionWC);
  return {
    latitude: CesiumRef.Math.toDegrees(cartographic.latitude),
    longitude: CesiumRef.Math.toDegrees(cartographic.longitude),
    altitude: cartographic.height,
    heading: CesiumRef.Math.toDegrees(viewer.camera.heading),
    pitch: CesiumRef.Math.toDegrees(viewer.camera.pitch),
    roll: CesiumRef.Math.toDegrees(viewer.camera.roll),
  };
}

export function markerToEntityOptions(
  CesiumRef: typeof Cesium,
  marker: MarkerDefinition,
): Cesium.Entity.ConstructorOptions {
  const position = CesiumRef.Cartesian3.fromDegrees(
    marker.longitude,
    marker.latitude,
    marker.altitude ?? 0,
  );

  const color = marker.color
    ? CesiumRef.Color.fromCssColorString(marker.color)
    : CesiumRef.Color.fromCssColorString("#3b82f6");

  const common: Cesium.Entity.ConstructorOptions = {
    id: marker.id,
    position,
    show: marker.show ?? true,
    description: marker.description ?? "",
  };

  if (marker.type === "point") {
    return {
      ...common,
      point: {
        pixelSize: 8,
        color,
        outlineColor: CesiumRef.Color.BLACK,
        outlineWidth: 1,
      },
    };
  }

  if (marker.type === "billboard") {
    const defaultIcon =
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="8" fill="#3b82f6" stroke="#ffffff" stroke-width="2"/></svg>',
      );
    return {
      ...common,
      billboard: {
        image: marker.iconUrl ?? defaultIcon,
        scale: 0.7,
        verticalOrigin: CesiumRef.VerticalOrigin.BOTTOM,
      },
    };
  }

  return {
    ...common,
    label: {
      text: marker.text ?? marker.id,
      fillColor: color,
      style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
      outlineColor: CesiumRef.Color.BLACK,
      outlineWidth: 2,
      verticalOrigin: CesiumRef.VerticalOrigin.BOTTOM,
      pixelOffset: new CesiumRef.Cartesian2(0, -12),
    },
  };
}

export async function loadGeoJsonToDataSource(
  CesiumRef: typeof Cesium,
  input: string | object,
  options?: {
    stroke?: string;
    fill?: string;
    strokeWidth?: number;
  },
): Promise<Cesium.GeoJsonDataSource> {
  const stroke = CesiumRef.Color.fromCssColorString(options?.stroke ?? "#3b82f6");
  const fill = CesiumRef.Color.fromCssColorString(options?.fill ?? "#3b82f633");
  const strokeWidth = options?.strokeWidth ?? 2;

  return CesiumRef.GeoJsonDataSource.load(input as unknown as object, {
    stroke,
    fill,
    strokeWidth,
    markerColor: stroke,
    markerSize: 10,
  });
}

