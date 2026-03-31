"use client";

import { useEffect, useMemo, useRef } from "react";
import type * as Cesium from "cesium";
import { useLayerStore } from "@/stores/useLayerStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { sentimentColor } from "@/types/news.types";

interface NewsLayerProps {
  viewer: Cesium.Viewer | null;
}

function iconForType(type: string): string {
  if (type === "conflict") return "⚔️";
  if (type === "protest") return "✊";
  if (type === "political") return "🏛️";
  if (type === "disaster") return "🌪️";
  if (type === "terrorism") return "⚠️";
  return "📰";
}

export function NewsLayer({ viewer }: NewsLayerProps) {
  const visible = useLayerStore((s) => s.layers.newsConflicts.visible);
  const events = useNewsEventStore((s) => s.getFilteredEvents());
  const selectNewsEvent = useNewsEventStore((s) => s.selectNewsEvent);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);
  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);

  const renderableEvents = useMemo(() => events.slice(0, 1000), [events]);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource("news-layer");
    dataSourceRef.current.clustering.enabled = true;
    dataSourceRef.current.clustering.pixelRange = 35;
    dataSourceRef.current.clustering.minimumClusterSize = 3;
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

    for (const event of renderableEvents) {
      entities.add({
        id: `news-${event.id}`,
        name: event.title,
        position: CesiumRef.Cartesian3.fromDegrees(event.longitude, event.latitude, 0),
        point: {
          pixelSize: Math.max(6, Math.min(16, 5 + event.relevanceScore / 12)),
          color: CesiumRef.Color.fromCssColorString(sentimentColor(event.sentiment)),
          outlineColor: CesiumRef.Color.fromCssColorString("#111827"),
          outlineWidth: 1,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: `${iconForType(event.type)} ${event.title.slice(0, 24)}`,
          font: "11px sans-serif",
          fillColor: CesiumRef.Color.WHITE,
          outlineColor: CesiumRef.Color.BLACK,
          outlineWidth: 2,
          style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new CesiumRef.Cartesian2(0, -14),
          distanceDisplayCondition: new CesiumRef.DistanceDisplayCondition(0, 180000),
          show: false,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
    }
  }, [renderableEvents, visible]);

  useEffect(() => {
    if (!viewer || !visible) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const handler = new CesiumRef.ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
      if (!dataSourceRef.current) return;
      for (const entity of dataSourceRef.current.entities.values) {
        if (entity.label?.show) {
          (entity.label.show as Cesium.ConstantProperty).setValue(false);
        }
      }
      const picked = viewer.scene.pick(movement.endPosition);
      if (!picked?.id?.id?.startsWith("news-")) return;
      const entity = picked.id as Cesium.Entity;
      if (entity.label?.show) {
        (entity.label.show as Cesium.ConstantProperty).setValue(true);
      }
    }, CesiumRef.ScreenSpaceEventType.MOUSE_MOVE);

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(movement.position);
      if (!picked?.id?.id?.startsWith("news-")) return;
      const id = picked.id.id.replace("news-", "");
      const event = useNewsEventStore.getState().getNewsEvent(id);
      if (!event) return;
      selectNewsEvent(id);
      setSelectedEntity({
        id: event.id,
        name: event.title,
        type: "news_event",
        category: event.category,
        description: event.description,
        properties: {
          source: event.source,
          location: event.location,
          country: event.country,
          sentiment: event.sentiment,
          relevance: event.relevanceScore,
          publishedAt: new Date(event.publishedAt).toISOString(),
        },
        coordinates: {
          latitude: event.latitude,
          longitude: event.longitude,
          altitude: 0,
        },
      });
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
    };
  }, [selectNewsEvent, setSelectedEntity, viewer, visible]);

  return null;
}
