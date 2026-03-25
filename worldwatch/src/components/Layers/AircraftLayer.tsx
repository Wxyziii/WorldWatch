"use client";

import { useCallback, useEffect, useRef } from "react";
import type * as Cesium from "cesium";
import { useAircraftStore } from "@/stores/useAircraftStore";
import { useLayerStore } from "@/stores/useLayerStore";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { interpolatePosition } from "@/services/aircraft.api";
import {
  getAltitudeCategory,
  ALTITUDE_COLORS,
  type Aircraft,
  type Position3D,
} from "@/types/aircraft.types";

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
  const aircraftMap = useAircraftStore((s) => s.aircraft);
  const getFilteredAircraft = useAircraftStore((s) => s.getFilteredAircraft);
  const showTrails = useAircraftStore((s) => s.showTrails);
  const selectAircraft = useAircraftStore((s) => s.selectAircraft);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);

  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const trailDataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const iconCacheRef = useRef<Map<string, string>>(new Map());

  const getAirplaneIcon = useCallback((color: string) => {
    if (!iconCacheRef.current.has(color)) {
      iconCacheRef.current.set(color, createAirplaneSvg(color));
    }
    return iconCacheRef.current.get(color)!;
  }, []);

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

  const createAircraftEntity = useCallback(
    (aircraft: Aircraft, CesiumRef: typeof Cesium, position: { latitude: number; longitude: number; altitude: number }) => {
      const altCategory = getAltitudeCategory(aircraft.altitude, aircraft.onGround);
      const colorHex = ALTITUDE_COLORS[altCategory];
      const headingRad = CesiumRef.Math.toRadians(aircraft.heading);

      return {
        id: `aircraft-${aircraft.icao24}`,
        name: aircraft.callsign ?? aircraft.icao24,
        position: CesiumRef.Cartesian3.fromDegrees(position.longitude, position.latitude, position.altitude),
        billboard: {
          image: getAirplaneIcon(colorHex),
          scale: 1,
          rotation: headingRad,
          alignedAxis: CesiumRef.Cartesian3.UNIT_Z,
          verticalOrigin: CesiumRef.VerticalOrigin.CENTER,
          horizontalOrigin: CesiumRef.HorizontalOrigin.CENTER,
          heightReference: aircraft.onGround ? CesiumRef.HeightReference.CLAMP_TO_GROUND : CesiumRef.HeightReference.NONE,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: aircraft.callsign ?? "",
          font: "bold 11px sans-serif",
          fillColor: CesiumRef.Color.WHITE,
          outlineColor: CesiumRef.Color.BLACK,
          outlineWidth: 2,
          style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new CesiumRef.Cartesian2(0, -18),
          distanceDisplayCondition: new CesiumRef.DistanceDisplayCondition(0, 200000),
          verticalOrigin: CesiumRef.VerticalOrigin.BOTTOM,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          show: Boolean(aircraft.callsign),
        },
      };
    },
    [getAirplaneIcon],
  );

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

    dataSourceRef.current.show = aircraftLayerVisible;
    if (trailDataSourceRef.current) {
      trailDataSourceRef.current.show = aircraftLayerVisible && showTrails;
    }
    if (!aircraftLayerVisible) return;

    const entities = dataSourceRef.current.entities;
    const existingIds = new Set<string>();
    const now = Date.now();
    const renderableAircraft = getRenderableAircraft();

    for (const aircraft of renderableAircraft) {
      const entityId = `aircraft-${aircraft.icao24}`;
      existingIds.add(entityId);
      const interpolatedPos = interpolatePosition(aircraft, now);
      const existing = entities.getById(entityId);

      if (existing) {
        const newPosition = CesiumRef.Cartesian3.fromDegrees(
          interpolatedPos.longitude,
          interpolatedPos.latitude,
          interpolatedPos.altitude,
        );
        if (existing.position) {
          (existing.position as Cesium.ConstantPositionProperty).setValue(newPosition);
        }
        if (existing.billboard?.rotation) {
          (existing.billboard.rotation as Cesium.ConstantProperty).setValue(
            CesiumRef.Math.toRadians(aircraft.heading),
          );
        }
        if (existing.billboard?.image) {
          const colorHex = ALTITUDE_COLORS[getAltitudeCategory(aircraft.altitude, aircraft.onGround)];
          (existing.billboard.image as Cesium.ConstantProperty).setValue(getAirplaneIcon(colorHex));
        }
      } else {
        entities.add(createAircraftEntity(aircraft, CesiumRef, interpolatedPos));
      }
    }

    const entitiesToRemove: Cesium.Entity[] = [];
    for (const entity of entities.values) {
      if (!existingIds.has(entity.id)) {
        entitiesToRemove.push(entity);
      }
    }
    for (const entity of entitiesToRemove) {
      entities.remove(entity);
    }
  }, [
    viewer,
    aircraftMap,
    aircraftLayerVisible,
    showTrails,
    createAircraftEntity,
    getAirplaneIcon,
    getRenderableAircraft,
  ]);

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

    for (const aircraft of renderableAircraft) {
      if (!aircraft.trail || aircraft.trail.length < 2) continue;
      const trailId = `trail-${aircraft.icao24}`;
      existingTrailIds.add(trailId);

      const positions = aircraft.trail.map((position: Position3D) =>
        CesiumRef.Cartesian3.fromDegrees(position.longitude, position.latitude, Math.max(position.altitude, 100)),
      );
      const color = CesiumRef.Color.fromCssColorString(
        ALTITUDE_COLORS[getAltitudeCategory(aircraft.altitude, aircraft.onGround)],
      ).withAlpha(0.5);

      const existingTrail = trailEntities.getById(trailId);
      if (existingTrail?.polyline?.positions) {
        (existingTrail.polyline.positions as Cesium.ConstantProperty).setValue(positions);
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

    const trailsToRemove: Cesium.Entity[] = [];
    for (const entity of trailEntities.values) {
      if (!existingTrailIds.has(entity.id)) {
        trailsToRemove.push(entity);
      }
    }
    for (const entity of trailsToRemove) {
      trailEntities.remove(entity);
    }
  }, [viewer, aircraftMap, showTrails, aircraftLayerVisible, getRenderableAircraft]);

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
      if (now - lastFrameTimeRef.current < 33) {
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }
      const entities = dataSourceRef.current?.entities;
      if (entities) {
        const renderableAircraft = getRenderableAircraft();
        for (const aircraft of renderableAircraft) {
          const entity = entities.getById(`aircraft-${aircraft.icao24}`);
          if (!entity?.position) continue;
          const interpolatedPos = interpolatePosition(aircraft, now);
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
  }, [viewer, aircraftMap, aircraftLayerVisible, getRenderableAircraft]);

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
        const aircraft = aircraftMap.get(icao24);
        if (aircraft) {
          setSelectedEntity({
            id: aircraft.icao24,
            name: aircraft.callsign ?? aircraft.icao24,
            type: "aircraft",
            description: `${aircraft.originCountry} | Alt: ${Math.round(aircraft.altitude)}m`,
            properties: {
              icao24: aircraft.icao24,
              callsign: aircraft.callsign,
              altitude: aircraft.altitude,
              velocity: aircraft.velocity,
              heading: aircraft.heading,
              verticalRate: aircraft.verticalRate,
              onGround: aircraft.onGround,
              originCountry: aircraft.originCountry,
            },
            coordinates: {
              latitude: aircraft.latitude,
              longitude: aircraft.longitude,
              altitude: aircraft.altitude,
            },
          });
        }
      }
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
    };
  }, [viewer, aircraftMap, selectAircraft, setSelectedEntity]);

  return null;
}
