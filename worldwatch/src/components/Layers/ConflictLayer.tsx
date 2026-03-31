"use client";

import { useEffect, useMemo, useRef } from "react";
import type * as Cesium from "cesium";
import { useLayerStore } from "@/stores/useLayerStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";
import { useGlobeStore } from "@/stores/useGlobeStore";

interface ConflictLayerProps {
  viewer: Cesium.Viewer | null;
}

function conflictColor(fatalities: number): string {
  if (fatalities >= 50) return "#dc2626";
  if (fatalities >= 10) return "#ea580c";
  if (fatalities > 0) return "#f59e0b";
  return "#a3a3a3";
}

export function ConflictLayer({ viewer }: ConflictLayerProps) {
  const visible = useLayerStore((s) => s.layers.newsConflicts.visible);
  const conflicts = useNewsEventStore((s) => Array.from(s.conflicts.values()));
  const selectConflictEvent = useNewsEventStore((s) => s.selectConflictEvent);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);
  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);

  const renderable = useMemo(() => conflicts.slice(0, 1000), [conflicts]);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource("conflict-layer");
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

    for (const event of renderable) {
      entities.add({
        id: `conflict-${event.id}`,
        name: event.title,
        position: CesiumRef.Cartesian3.fromDegrees(event.longitude, event.latitude, 0),
        billboard: {
          image: "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><text x="4" y="20" font-size="18">⚔️</text></svg>'),
          scale: 0.85,
          verticalOrigin: CesiumRef.VerticalOrigin.BOTTOM,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        point: {
          pixelSize: Math.max(5, Math.min(14, 5 + event.fatalities / 5)),
          color: CesiumRef.Color.fromCssColorString(conflictColor(event.fatalities)),
          outlineColor: CesiumRef.Color.BLACK,
          outlineWidth: 1,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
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
      if (!picked?.id?.id?.startsWith("conflict-")) return;
      const id = picked.id.id.replace("conflict-", "");
      const event = useNewsEventStore.getState().getConflictEvent(id);
      if (!event) return;
      selectConflictEvent(id);
      setSelectedEntity({
        id: event.id,
        name: event.title,
        type: "conflict_event",
        category: event.category,
        description: event.description,
        properties: {
          eventType: event.eventType,
          actors: event.actors.join(", "),
          fatalities: event.fatalities,
          source: event.source,
          country: event.country,
          location: event.location,
          notes: event.notes ?? "",
        },
        coordinates: {
          latitude: event.latitude,
          longitude: event.longitude,
          altitude: 0,
        },
      });
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => handler.destroy();
  }, [selectConflictEvent, setSelectedEntity, viewer, visible]);

  return null;
}
