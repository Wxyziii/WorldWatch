"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import type * as Cesium from "cesium";
import { useLayerStore } from "@/stores/useLayerStore";
import { useShipStore } from "@/stores/useShipStore";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { interpolateShipPosition } from "@/services/ships.api";
import {
  NAV_STATUS_COLOR,
  NAV_STATUS_LABEL,
  SHIP_TYPE_LABEL,
  type Ship,
} from "@/types/ship.types";

interface ShipLayerProps {
  viewer: Cesium.Viewer | null;
}

function createShipSvg(color: string, type: Ship["shipType"]): string {
  const silhouetteByType: Record<Ship["shipType"], string> = {
    cargo: "M3 16 L21 16 L19 20 L5 20 Z M6 12 L18 12 L19 16 L5 16 Z",
    tanker: "M2 17 L22 17 L20 20 L4 20 Z M7 12 L17 12 L18 17 L6 17 Z",
    passenger: "M4 16 L20 16 L19 20 L5 20 Z M6 8 L18 8 L18 16 L6 16 Z",
    fishing: "M3 17 L21 17 L19 20 L5 20 Z M8 10 L14 10 L16 17 L6 17 Z",
    tug: "M5 17 L19 17 L18 20 L6 20 Z M8 11 L15 11 L16 17 L7 17 Z",
    pleasure: "M4 17 L20 17 L18 20 L6 20 Z M9 12 L16 12 L16 17 L8 17 Z",
    military: "M3 16 L21 16 L20 20 L4 20 Z M5 10 L19 10 L19 16 L5 16 Z",
    sailing: "M5 17 L19 17 L17 20 L7 20 Z M11 6 L16 16 L11 16 Z",
    other: "M3 17 L21 17 L19 20 L5 20 Z M7 11 L17 11 L18 17 L6 17 Z",
  };

  const path = silhouetteByType[type] ?? silhouetteByType.other;
  return `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <path d="${path}" fill="${color}" stroke="#111827" stroke-width="0.8" />
</svg>
`)}`;
}

export function ShipLayer({ viewer }: ShipLayerProps) {
  const shipsVisible = useLayerStore((s) => s.layers.ships.visible);
  const getFilteredShips = useShipStore((s) => s.getFilteredShips);
  const showTrails = useShipStore((s) => s.showTrails);
  const selectShip = useShipStore((s) => s.selectShip);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);

  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const trailDataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const iconCacheRef = useRef<Map<string, string>>(new Map());
  const lastFrameTimeRef = useRef(0);

  const renderableShips = useMemo(() => {
    const filtered = getFilteredShips();
    if (!viewer || filtered.length <= 1500) {
      return filtered;
    }
    const cameraHeight = viewer.camera.positionCartographic.height;
    const hardCap = cameraHeight > 4_000_000 ? 800 : 1500;
    return filtered.slice(0, hardCap);
  }, [getFilteredShips, viewer]);

  const getShipIcon = useCallback((ship: Ship) => {
    const color = NAV_STATUS_COLOR[ship.navStatus];
    const cacheKey = `${ship.shipType}:${color}`;
    if (!iconCacheRef.current.has(cacheKey)) {
      iconCacheRef.current.set(cacheKey, createShipSvg(color, ship.shipType));
    }
    return iconCacheRef.current.get(cacheKey)!;
  }, []);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource("ships-layer");
    viewer.dataSources.add(dataSourceRef.current);
    trailDataSourceRef.current = new CesiumRef.CustomDataSource("ships-trails");
    viewer.dataSources.add(trailDataSourceRef.current);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (dataSourceRef.current && viewer.dataSources.contains(dataSourceRef.current)) {
        viewer.dataSources.remove(dataSourceRef.current, true);
      }
      if (trailDataSourceRef.current && viewer.dataSources.contains(trailDataSourceRef.current)) {
        viewer.dataSources.remove(trailDataSourceRef.current, true);
      }
      dataSourceRef.current = null;
      trailDataSourceRef.current = null;
    };
  }, [viewer]);

  useEffect(() => {
    if (!viewer || !dataSourceRef.current) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current.show = shipsVisible;
    if (trailDataSourceRef.current) {
      trailDataSourceRef.current.show = shipsVisible && showTrails;
    }
    if (!shipsVisible) return;

    const entities = dataSourceRef.current.entities;
    const existingIds = new Set<string>();
    const now = Date.now();

    for (const ship of renderableShips) {
      const id = `ship-${ship.mmsi}`;
      existingIds.add(id);
      const interpolated = interpolateShipPosition(ship, now);
      const existing = entities.getById(id);
      const rotation = CesiumRef.Math.toRadians(ship.heading ?? ship.cog ?? 0);
      const cartesian = CesiumRef.Cartesian3.fromDegrees(interpolated.longitude, interpolated.latitude, 0);

      if (existing) {
        (existing.position as Cesium.ConstantPositionProperty).setValue(cartesian);
        if (existing.billboard?.rotation) {
          (existing.billboard.rotation as Cesium.ConstantProperty).setValue(rotation);
        }
        if (existing.billboard?.image) {
          (existing.billboard.image as Cesium.ConstantProperty).setValue(getShipIcon(ship));
        }
      } else {
        entities.add({
          id,
          name: ship.name,
          position: cartesian,
          billboard: {
            image: getShipIcon(ship),
            scale: 1,
            rotation,
            alignedAxis: CesiumRef.Cartesian3.UNIT_Z,
            verticalOrigin: CesiumRef.VerticalOrigin.CENTER,
            horizontalOrigin: CesiumRef.HorizontalOrigin.CENTER,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
          label: {
            text: ship.name,
            font: "bold 11px sans-serif",
            fillColor: CesiumRef.Color.WHITE,
            outlineColor: CesiumRef.Color.BLACK,
            outlineWidth: 2,
            style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new CesiumRef.Cartesian2(0, -16),
            distanceDisplayCondition: new CesiumRef.DistanceDisplayCondition(0, 180000),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            show: Boolean(ship.name),
          },
        });
      }
    }

    for (const entity of entities.values) {
      if (!existingIds.has(entity.id)) {
        entities.remove(entity);
      }
    }
  }, [getShipIcon, renderableShips, shipsVisible, showTrails, viewer]);

  useEffect(() => {
    if (!trailDataSourceRef.current) return;
    if (!shipsVisible || !showTrails) {
      trailDataSourceRef.current.entities.removeAll();
      return;
    }
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const entities = trailDataSourceRef.current.entities;
    const existingIds = new Set<string>();
    for (const ship of renderableShips) {
      if (!ship.trail || ship.trail.length < 2) continue;
      const id = `ship-trail-${ship.mmsi}`;
      existingIds.add(id);
      const positions = ship.trail.map((point) => CesiumRef.Cartesian3.fromDegrees(point.longitude, point.latitude, 0));
      const material = CesiumRef.Color.fromCssColorString(NAV_STATUS_COLOR[ship.navStatus]).withAlpha(0.55);
      const existing = entities.getById(id);
      if (existing?.polyline?.positions) {
        (existing.polyline.positions as Cesium.ConstantProperty).setValue(positions);
      } else {
        entities.add({
          id,
          polyline: {
            positions,
            width: 2,
            material,
            clampToGround: true,
          },
        });
      }
    }

    for (const entity of entities.values) {
      if (!existingIds.has(entity.id)) {
        entities.remove(entity);
      }
    }
  }, [renderableShips, shipsVisible, showTrails]);

  useEffect(() => {
    if (!viewer || !shipsVisible || !dataSourceRef.current) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      return;
    }
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const animate = () => {
      const now = Date.now();
      if (now - lastFrameTimeRef.current < 33) {
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }
      const entities = dataSourceRef.current?.entities;
      if (entities) {
        for (const ship of renderableShips) {
          const entity = entities.getById(`ship-${ship.mmsi}`);
          if (!entity?.position) continue;
          const interpolated = interpolateShipPosition(ship, now);
          (entity.position as Cesium.ConstantPositionProperty).setValue(
            CesiumRef.Cartesian3.fromDegrees(interpolated.longitude, interpolated.latitude, 0),
          );
        }
      }
      lastFrameTimeRef.current = now;
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [renderableShips, shipsVisible, viewer]);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const handler = new CesiumRef.ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(movement.position);
      if (picked?.id?.id?.startsWith("ship-")) {
        const mmsi = picked.id.id.replace("ship-", "");
        const ship = useShipStore.getState().getShip(mmsi);
        if (!ship) return;

        selectShip(mmsi);
        setSelectedEntity({
          id: ship.mmsi,
          name: ship.name,
          type: "ship",
          category: ship.shipType,
          description: `${SHIP_TYPE_LABEL[ship.shipType]} | ${NAV_STATUS_LABEL[ship.navStatus]}`,
          properties: {
            mmsi: ship.mmsi,
            shipType: ship.shipType,
            navStatus: ship.navStatus,
            sog: ship.sog,
            cog: ship.cog,
            heading: ship.heading,
          },
          coordinates: {
            latitude: ship.latitude,
            longitude: ship.longitude,
            altitude: 0,
          },
        });
      }
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
    };
  }, [setSelectedEntity, selectShip, viewer]);

  return null;
}
