"use client";

import { useEffect, useMemo, useRef } from "react";
import type * as Cesium from "cesium";
import { useLayerStore } from "@/stores/useLayerStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { hotspotColor } from "@/types/news.types";

interface HotspotLayerProps {
  viewer: Cesium.Viewer | null;
}

export function HotspotLayer({ viewer }: HotspotLayerProps) {
  const visible = useLayerStore((s) => s.layers.newsConflicts.visible);
  const hotspots = useNewsEventStore((s) => s.hotspots);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);
  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);

  const renderable = useMemo(() => hotspots.slice(0, 200), [hotspots]);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource("hotspots-layer");
    viewer.dataSources.add(dataSourceRef.current);
    return () => {
      if (dataSourceRef.current && viewer.dataSources.contains(dataSourceRef.current)) {
        viewer.dataSources.remove(dataSourceRef.current, true);
      }
      dataSourceRef.current = null;
    };
  }, [viewer]);

  useEffect(() => {
    if (!dataSourceRef.current) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current.show = visible;
    const entities = dataSourceRef.current.entities;
    entities.removeAll();
    if (!visible) return;

    for (const hotspot of renderable) {
      const color = hotspotColor(hotspot.severity);
      const radiusMeters = Math.max(20_000, hotspot.radiusKm * 1_000);
      entities.add({
        id: `hotspot-${hotspot.name.replace(/\s+/g, "-").toLowerCase()}`,
        name: hotspot.name,
        position: CesiumRef.Cartesian3.fromDegrees(hotspot.center[1], hotspot.center[0], 0),
        ellipse: {
          semiMinorAxis: radiusMeters,
          semiMajorAxis: radiusMeters,
          material: CesiumRef.Color.fromCssColorString(color).withAlpha(0.16),
          outline: true,
          outlineColor: CesiumRef.Color.fromCssColorString(color).withAlpha(0.8),
          outlineWidth: 2,
          heightReference: CesiumRef.HeightReference.CLAMP_TO_GROUND,
        },
        label: {
          text: `${hotspot.name} (${hotspot.eventCount})`,
          font: "11px sans-serif",
          fillColor: CesiumRef.Color.WHITE,
          outlineColor: CesiumRef.Color.BLACK,
          outlineWidth: 2,
          style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new CesiumRef.Cartesian2(0, -12),
          distanceDisplayCondition: new CesiumRef.DistanceDisplayCondition(0, 5_000_000),
        },
      });
    }
  }, [renderable, visible]);

  useEffect(() => {
    if (!viewer || !visible) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;
    const handler = new CesiumRef.ScreenSpaceEventHandler(viewer.scene.canvas);

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(movement.position);
      if (!picked?.id?.id?.startsWith("hotspot-")) return;
      const entityName = String(picked.id?.name ?? "");
      const hotspot = useNewsEventStore.getState().hotspots.find((item) => item.name === entityName);
      if (!hotspot) return;
      setSelectedEntity({
        id: hotspot.name,
        name: hotspot.name,
        type: "hotspot",
        category: hotspot.severity,
        description: `Hotspot trend: ${hotspot.trend}`,
        properties: {
          severity: hotspot.severity,
          score: hotspot.severityScore,
          eventCount: hotspot.eventCount,
          trend: hotspot.trend,
          topCategories: hotspot.topCategories.join(", "),
        },
        coordinates: {
          latitude: hotspot.center[0],
          longitude: hotspot.center[1],
          altitude: 0,
        },
      });
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => handler.destroy();
  }, [setSelectedEntity, viewer, visible]);

  return null;
}
