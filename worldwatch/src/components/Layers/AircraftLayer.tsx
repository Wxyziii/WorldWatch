"use client";

import { useEffect, useRef, useCallback } from "react";
import type * as Cesium from "cesium";
import { useAircraftStore } from "@/stores/useAircraftStore";
import { useLayerStore } from "@/stores/useLayerStore";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { interpolatePosition } from "@/services/aircraft.api";
import {
  getAltitudeCategory,
  ALTITUDE_COLORS,
  type Aircraft,
} from "@/types/aircraft.types";

// Proper airplane silhouette SVG (top-down view)
function createAirplaneSvg(color: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <path fill="${color}" stroke="#000" stroke-width="0.5" d="
    M12 2
    L14 8
    L21 10
    L21 12
    L14 11
    L14 17
    L17 19
    L17 20
    L12 19
    L7 20
    L7 19
    L10 17
    L10 11
    L3 12
    L3 10
    L10 8
    Z
  "/>
</svg>
`)}`;
}

interface AircraftLayerProps {
  viewer: Cesium.Viewer | null;
}

export function AircraftLayer({ viewer }: AircraftLayerProps) {
  const aircraftLayerVisible = useLayerStore((s) => s.layers.aircraft.visible);
  const aircraft = useAircraftStore((s) => s.aircraft);
  const getFilteredAircraft = useAircraftStore((s) => s.getFilteredAircraft);
  const showTrails = useAircraftStore((s) => s.showTrails);
  const selectAircraft = useAircraftStore((s) => s.selectAircraft);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);

  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const trailDataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const iconCacheRef = useRef<Map<string, string>>(new Map());

  // Cache airplane icons by color
  const getAirplaneIcon = useCallback((color: string) => {
    if (!iconCacheRef.current.has(color)) {
      iconCacheRef.current.set(color, createAirplaneSvg(color));
    }
    return iconCacheRef.current.get(color)!;
  }, []);

  // Initialize data sources
  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource("aircraft-layer");
    dataSourceRef.current.clustering.enabled = false;
    viewer.dataSources.add(dataSourceRef.current);

    trailDataSourceRef.current = new CesiumRef.CustomDataSource("aircraft-trails");
    viewer.dataSources.add(trailDataSourceRef.current);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (dataSourceRef.current && viewer.dataSources.contains(dataSourceRef.current)) {
        viewer.dataSources.remove(dataSourceRef.current, true);
        dataSourceRef.current = null;
      }
      if (trailDataSourceRef.current && viewer.dataSources.contains(trailDataSourceRef.current)) {
        viewer.dataSources.remove(trailDataSourceRef.current, true);
        trailDataSourceRef.current = null;
      }
    };
  }, [viewer]);

  // Create aircraft entity
  const createAircraftEntity = useCallback(
    (ac: Aircraft, CesiumRef: typeof Cesium, pos: { latitude: number; longitude: number; altitude: number }) => {
      const altCategory = getAltitudeCategory(ac.altitude, ac.onGround);
      const colorHex = ALTITUDE_COLORS[altCategory];

      const position = CesiumRef.Cartesian3.fromDegrees(pos.longitude, pos.latitude, pos.altitude);
      const headingRad = CesiumRef.Math.toRadians(ac.heading);

      return {
        id: `aircraft-${ac.icao24}`,
        name: ac.callsign ?? ac.icao24,
        position,
        billboard: {
          image: getAirplaneIcon(colorHex),
          scale: 1.0,
          rotation: headingRad,
          alignedAxis: CesiumRef.Cartesian3.UNIT_Z,
          verticalOrigin: CesiumRef.VerticalOrigin.CENTER,
          horizontalOrigin: CesiumRef.HorizontalOrigin.CENTER,
          heightReference: ac.onGround ? CesiumRef.HeightReference.CLAMP_TO_GROUND : CesiumRef.HeightReference.NONE,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: ac.callsign ?? "",
          font: "bold 11px sans-serif",
          fillColor: CesiumRef.Color.WHITE,
          outlineColor: CesiumRef.Color.BLACK,
          outlineWidth: 2,
          style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new CesiumRef.Cartesian2(0, -18),
          distanceDisplayCondition: new CesiumRef.DistanceDisplayCondition(0, 200000),
          verticalOrigin: CesiumRef.VerticalOrigin.BOTTOM,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          show: !!ac.callsign,
        },
      };
    },
    [getAirplaneIcon],
  );

  // Update entities when aircraft data changes
  useEffect(() => {
    if (!viewer || !dataSourceRef.current) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current.show = aircraftLayerVisible;
    if (trailDataSourceRef.current) {
      trailDataSourceRef.current.show = aircraftLayerVisible && showTrails;
    }

    if (!aircraftLayerVisible) {
      return;
    }

    const entities = dataSourceRef.current.entities;
    const existingIds = new Set<string>();
    const currentTime = Date.now();
    const renderableAircraft = getRenderableAircraft();

    // Update or add aircraft
    for (const ac of renderableAircraft) {
      const entityId = `aircraft-${ac.icao24}`;
      existingIds.add(entityId);

      const interpolatedPos = interpolatePosition(ac, currentTime);
      const existing = entities.getById(entityId);

      if (existing) {
        // Update existing entity
        const newPosition = CesiumRef.Cartesian3.fromDegrees(
          interpolatedPos.longitude,
          interpolatedPos.latitude,
          interpolatedPos.altitude,
        );
        if (existing.position) {
          (existing.position as Cesium.ConstantPositionProperty).setValue(newPosition);
        }
        if (existing.billboard?.rotation) {
          const headingRad = CesiumRef.Math.toRadians(ac.heading);
          (existing.billboard.rotation as Cesium.ConstantProperty).setValue(headingRad);
        }
        // Update color based on altitude
        if (existing.billboard?.image) {
          const altCategory = getAltitudeCategory(ac.altitude, ac.onGround);
          const colorHex = ALTITUDE_COLORS[altCategory];
          (existing.billboard.image as Cesium.ConstantProperty).setValue(getAirplaneIcon(colorHex));
        }
      } else {
        entities.add(createAircraftEntity(ac, CesiumRef, interpolatedPos));
      }
    }

    // Remove stale entities
    const entitiesToRemove: Cesium.Entity[] = [];
    for (let i = 0; i < entities.values.length; i++) {
      const entity = entities.values[i];
      if (!existingIds.has(entity.id)) {
        entitiesToRemove.push(entity);
      }
    }
    for (const entity of entitiesToRemove) {
      entities.remove(entity);
    }
  }, [
    viewer,
    aircraft,
    aircraftLayerVisible,
    showTrails,
    createAircraftEntity,
    getAirplaneIcon,
    getRenderableAircraft,
  ]);

  // Update trails separately (less frequently)
  useEffect(() => {
    if (!viewer || !trailDataSourceRef.current || !showTrails || !aircraftLayerVisible) {
      if (trailDataSourceRef.current) {
        trailDataSourceRef.current.entities.removeAll();
      }
      return;
    }

    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const trailEntities = trailDataSourceRef.current.entities;
    const existingTrailIds = new Set<string>();

    const renderableAircraft = getRenderableAircraft();
    for (const ac of renderableAircraft) {
      if (!ac.trail || ac.trail.length < 2) continue;

      const trailId = `trail-${ac.icao24}`;
      existingTrailIds.add(trailId);

      const positions = ac.trail.map((p) =>
        CesiumRef.Cartesian3.fromDegrees(p.longitude, p.latitude, Math.max(p.altitude, 100)),
      );

      const altCategory = getAltitudeCategory(ac.altitude, ac.onGround);
      const color = CesiumRef.Color.fromCssColorString(ALTITUDE_COLORS[altCategory]).withAlpha(0.5);

      const existingTrail = trailEntities.getById(trailId);
      if (existingTrail) {
        if (existingTrail.polyline?.positions) {
          (existingTrail.polyline.positions as Cesium.ConstantProperty).setValue(positions);
        }
      } else {
        trailEntities.add({
          id: trailId,
          polyline: {
            positions,
            width: 2,
            material: color,
            clampToGround: false,
          },
        });
      }
    }

    // Remove orphaned trails
    const trailsToRemove: Cesium.Entity[] = [];
    for (let i = 0; i < trailEntities.values.length; i++) {
      const entity = trailEntities.values[i];
      if (!existingTrailIds.has(entity.id)) {
        trailsToRemove.push(entity);
      }
    }
    for (const entity of trailsToRemove) {
      trailEntities.remove(entity);
    }
  }, [viewer, aircraft, showTrails, aircraftLayerVisible, getRenderableAircraft]);

  // Smooth animation loop (throttled to 15fps for performance)
  useEffect(() => {
    if (!viewer || !aircraftLayerVisible) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      return;
    }

    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef || !dataSourceRef.current) return;

    const animate = () => {
      const now = Date.now();
      // Throttle to ~15fps (66ms) for smoother performance
      if (now - lastFrameTimeRef.current < 66) {
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }

      const entities = dataSourceRef.current?.entities;
      if (entities) {
        const renderableAircraft = getRenderableAircraft();
        for (const ac of renderableAircraft) {
          const entity = entities.getById(`aircraft-${ac.icao24}`);
          if (!entity?.position) continue;

          const interpolatedPos = interpolatePosition(ac, now);
          const newPosition = CesiumRef.Cartesian3.fromDegrees(
            interpolatedPos.longitude,
            interpolatedPos.latitude,
            interpolatedPos.altitude,
          );
          (entity.position as Cesium.ConstantPositionProperty).setValue(newPosition);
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
  }, [viewer, aircraft, aircraftLayerVisible, getRenderableAircraft]);

  // Click handler for selection
  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const handler = new CesiumRef.ScreenSpaceEventHandler(viewer.scene.canvas);

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(movement.position);

      if (picked?.id?.id?.startsWith("aircraft-")) {
        const icao24 = picked.id.id.replace("aircraft-", "");
        selectAircraft(icao24);

        const ac = aircraft.get(icao24);
        if (ac) {
          setSelectedEntity({
            id: ac.icao24,
            name: ac.callsign ?? ac.icao24,
            type: "aircraft",
            description: `${ac.originCountry} | Alt: ${Math.round(ac.altitude)}m`,
            properties: {
              icao24: ac.icao24,
              callsign: ac.callsign,
              altitude: ac.altitude,
              velocity: ac.velocity,
              heading: ac.heading,
              verticalRate: ac.verticalRate,
              onGround: ac.onGround,
              originCountry: ac.originCountry,
            },
            coordinates: {
              latitude: ac.latitude,
              longitude: ac.longitude,
              altitude: ac.altitude,
            },
          });
        }
      }
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
    };
  }, [viewer, aircraft, selectAircraft, setSelectedEntity]);

  return null;
}
  const getRenderableAircraft = useCallback(() => {
    const filtered = getFilteredAircraft();
    if (!viewer) {
      return filtered;
    }

    if (filtered.length <= 1200) {
      return filtered;
    }

    const cameraHeight = viewer.camera.positionCartographic.height;
    const hardCap = cameraHeight > 4_000_000 ? 700 : 1200;
    return filtered.slice(0, hardCap);
  }, [getFilteredAircraft, viewer]);
