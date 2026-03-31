"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import type * as Cesium from "cesium";
import { useLayerStore } from "@/stores/useLayerStore";
import { useSatelliteStore } from "@/stores/useSatelliteStore";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { SATELLITE_CATEGORY_COLOR, SATELLITE_CATEGORY_LABEL, type Satellite } from "@/types/satellite.types";

interface SatelliteLayerProps {
  viewer: Cesium.Viewer | null;
}

function createSatelliteIcon(color: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <circle cx="12" cy="12" r="4" fill="${color}" stroke="#0f172a" stroke-width="0.8"/>
  <path d="M2 12h6M16 12h6M12 2v6M12 16v6" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>
</svg>
`)}`;
}

export function SatelliteLayer({ viewer }: SatelliteLayerProps) {
  const satellitesVisible = useLayerStore((s) => s.layers.satellites.visible);
  const getFilteredSatellites = useSatelliteStore((s) => s.getFilteredSatellites);
  const orbits = useSatelliteStore((s) => s.orbits);
  const coverage = useSatelliteStore((s) => s.coverage);
  const filters = useSatelliteStore((s) => s.filters);
  const trackedSatelliteId = useSatelliteStore((s) => s.trackedSatelliteId);
  const selectSatellite = useSatelliteStore((s) => s.selectSatellite);
  const trackSatellite = useSatelliteStore((s) => s.trackSatellite);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);
  const flyTo = useGlobeStore((s) => s.flyTo);

  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const orbitDataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const coverageDataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const animationRef = useRef<number | null>(null);
  const iconCacheRef = useRef<Map<string, string>>(new Map());
  const lastFrameRef = useRef(0);

  const renderableSatellites = useMemo(() => {
    const all = getFilteredSatellites();
    if (!viewer || all.length <= 1000) {
      return all;
    }
    return all.slice(0, 1000);
  }, [getFilteredSatellites, viewer]);

  const getIcon = useCallback((satellite: Satellite) => {
    const color = SATELLITE_CATEGORY_COLOR[satellite.category];
    if (!iconCacheRef.current.has(color)) {
      iconCacheRef.current.set(color, createSatelliteIcon(color));
    }
    return iconCacheRef.current.get(color)!;
  }, []);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource("satellite-layer");
    orbitDataSourceRef.current = new CesiumRef.CustomDataSource("satellite-orbits");
    coverageDataSourceRef.current = new CesiumRef.CustomDataSource("satellite-coverage");
    viewer.dataSources.add(dataSourceRef.current);
    viewer.dataSources.add(orbitDataSourceRef.current);
    viewer.dataSources.add(coverageDataSourceRef.current);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      for (const source of [dataSourceRef.current, orbitDataSourceRef.current, coverageDataSourceRef.current]) {
        if (source && viewer.dataSources.contains(source)) {
          viewer.dataSources.remove(source, true);
        }
      }
      dataSourceRef.current = null;
      orbitDataSourceRef.current = null;
      coverageDataSourceRef.current = null;
    };
  }, [viewer]);

  useEffect(() => {
    if (!dataSourceRef.current) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current.show = satellitesVisible;
    if (orbitDataSourceRef.current) {
      orbitDataSourceRef.current.show = satellitesVisible && filters.showOrbits;
    }
    if (coverageDataSourceRef.current) {
      coverageDataSourceRef.current.show = satellitesVisible && filters.showCoverage;
    }
    if (!satellitesVisible) return;

    const entities = dataSourceRef.current.entities;
    const existingIds = new Set<string>();
    for (const satellite of renderableSatellites) {
      if (!satellite.position) continue;
      const id = `satellite-${satellite.id}`;
      existingIds.add(id);
      const existing = entities.getById(id);
      const cartesian = CesiumRef.Cartesian3.fromDegrees(
        satellite.position.longitude,
        satellite.position.latitude,
        satellite.position.altitude * 1000,
      );

      if (existing) {
        (existing.position as Cesium.ConstantPositionProperty).setValue(cartesian);
        if (existing.billboard?.image) {
          (existing.billboard.image as Cesium.ConstantProperty).setValue(getIcon(satellite));
        }
      } else {
        entities.add({
          id,
          name: satellite.name,
          position: cartesian,
          billboard: {
            image: getIcon(satellite),
            scale: 0.9,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
          label: {
            text: `${satellite.name} • ${Math.round(satellite.altitude ?? 0)} km`,
            font: "11px sans-serif",
            fillColor: CesiumRef.Color.WHITE,
            outlineColor: CesiumRef.Color.BLACK,
            outlineWidth: 2,
            style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new CesiumRef.Cartesian2(0, -16),
            distanceDisplayCondition: new CesiumRef.DistanceDisplayCondition(0, 3_000_000),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            show: true,
          },
        });
      }
    }

    for (const entity of entities.values) {
      if (!existingIds.has(entity.id)) {
        entities.remove(entity);
      }
    }
  }, [filters.showCoverage, filters.showOrbits, getIcon, renderableSatellites, satellitesVisible]);

  useEffect(() => {
    if (!orbitDataSourceRef.current || !filters.showOrbits) {
      orbitDataSourceRef.current?.entities.removeAll();
      return;
    }
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;
    const entities = orbitDataSourceRef.current.entities;
    entities.removeAll();

    for (const [id, points] of orbits.entries()) {
      if (!points || points.length < 2) continue;
      const satellite = useSatelliteStore.getState().getSatellite(id);
      const color = satellite ? SATELLITE_CATEGORY_COLOR[satellite.category] : "#22d3ee";
      entities.add({
        id: `orbit-${id}`,
        polyline: {
          positions: points.map((point) =>
            CesiumRef.Cartesian3.fromDegrees(point.longitude, point.latitude, point.altitude * 1000),
          ),
          width: 1.6,
          material: CesiumRef.Color.fromCssColorString(color).withAlpha(0.8),
        },
      });
    }
  }, [filters.showOrbits, orbits]);

  useEffect(() => {
    if (!coverageDataSourceRef.current || !filters.showCoverage) {
      coverageDataSourceRef.current?.entities.removeAll();
      return;
    }
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;
    const entities = coverageDataSourceRef.current.entities;
    entities.removeAll();

    if (!trackedSatelliteId) {
      return;
    }
    const points = coverage.get(trackedSatelliteId);
    if (!points || points.length < 3) {
      return;
    }
    const satellite = useSatelliteStore.getState().getSatellite(trackedSatelliteId);
    const color = satellite ? SATELLITE_CATEGORY_COLOR[satellite.category] : "#22d3ee";
    entities.add({
      id: `coverage-${trackedSatelliteId}`,
      polygon: {
        hierarchy: CesiumRef.Cartesian3.fromDegreesArray(
          points.flatMap((point) => [point.longitude, point.latitude]),
        ),
        material: CesiumRef.Color.fromCssColorString(color).withAlpha(0.2),
        outline: true,
        outlineColor: CesiumRef.Color.fromCssColorString(color).withAlpha(0.7),
      },
    });
  }, [coverage, filters.showCoverage, trackedSatelliteId]);

  useEffect(() => {
    if (!viewer || !satellitesVisible || !dataSourceRef.current) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      return;
    }
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const animate = () => {
      const now = Date.now();
      if (now - lastFrameRef.current < 33) {
        animationRef.current = requestAnimationFrame(animate);
        return;
      }

      const tracked = trackedSatelliteId ? useSatelliteStore.getState().getSatellite(trackedSatelliteId) : null;
      if (tracked?.position) {
        flyTo({
          destination: {
            latitude: tracked.position.latitude,
            longitude: tracked.position.longitude,
            altitude: Math.max(200_000, tracked.position.altitude * 1800),
            pitch: -45,
          },
          duration: 0.1,
        });
      }

      lastFrameRef.current = now;
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [flyTo, satellitesVisible, trackedSatelliteId, viewer]);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const handler = new CesiumRef.ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(movement.position);
      if (!picked?.id?.id?.startsWith("satellite-")) {
        return;
      }
      const id = picked.id.id.replace("satellite-", "");
      const satellite = useSatelliteStore.getState().getSatellite(id);
      if (!satellite) {
        return;
      }

      selectSatellite(id);
      trackSatellite(id);
      setSelectedEntity({
        id: satellite.id,
        name: satellite.name,
        type: "satellite",
        category: satellite.category,
        description: `${SATELLITE_CATEGORY_LABEL[satellite.category]} • NORAD ${satellite.id}`,
        properties: {
          norad: satellite.id,
          category: satellite.category,
          altitudeKm: satellite.altitude ? Math.round(satellite.altitude) : null,
          velocityKms: satellite.velocity ? Number(satellite.velocity.speed.toFixed(2)) : null,
          periodMin: Number(satellite.period.toFixed(1)),
          inclination: Number(satellite.inclination.toFixed(2)),
          apogeeKm: Number(satellite.apogee.toFixed(1)),
          perigeeKm: Number(satellite.perigee.toFixed(1)),
          sunlight: satellite.visibility,
          tleEpoch: new Date(satellite.tle.epoch).toISOString(),
        },
        coordinates: satellite.position
          ? {
              latitude: satellite.position.latitude,
              longitude: satellite.position.longitude,
              altitude: satellite.position.altitude * 1000,
            }
          : undefined,
      });
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
    };
  }, [selectSatellite, setSelectedEntity, trackSatellite, viewer]);

  return null;
}
