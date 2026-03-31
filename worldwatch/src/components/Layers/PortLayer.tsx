"use client";

import { useEffect, useMemo, useRef } from "react";
import type * as Cesium from "cesium";
import { useLayerStore } from "@/stores/useLayerStore";
import { useShipStore } from "@/stores/useShipStore";
import { useGlobeStore } from "@/stores/useGlobeStore";

interface PortLayerProps {
  viewer: Cesium.Viewer | null;
}

export function PortLayer({ viewer }: PortLayerProps) {
  const infrastructureVisible = useLayerStore((s) => s.layers.infrastructure.visible);
  const ports = useShipStore((s) => s.ports);
  const selectPort = useShipStore((s) => s.selectPort);
  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);
  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);

  const renderablePorts = useMemo(() => Array.from(ports.values()), [ports]);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource("ports-layer");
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
    dataSourceRef.current.show = infrastructureVisible;
    if (!infrastructureVisible) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const entities = dataSourceRef.current.entities;
    const ids = new Set<string>();
    for (const port of renderablePorts) {
      const id = `port-${port.id}`;
      ids.add(id);
      const existing = entities.getById(id);
      const size = Math.max(6, Math.min(16, 4 + port.importance));
      if (!existing) {
        entities.add({
          id,
          name: port.name,
          position: CesiumRef.Cartesian3.fromDegrees(port.longitude, port.latitude, 0),
          point: {
            pixelSize: size,
            color: CesiumRef.Color.fromCssColorString("#22c55e"),
            outlineColor: CesiumRef.Color.fromCssColorString("#111827"),
            outlineWidth: 1,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
          label: {
            text: port.name,
            font: "11px sans-serif",
            fillColor: CesiumRef.Color.WHITE,
            outlineColor: CesiumRef.Color.BLACK,
            outlineWidth: 2,
            style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new CesiumRef.Cartesian2(0, -14),
            distanceDisplayCondition: new CesiumRef.DistanceDisplayCondition(0, 200000),
            show: false,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
        });
      }
    }
    for (const entity of entities.values) {
      if (!ids.has(entity.id)) {
        entities.remove(entity);
      }
    }
  }, [infrastructureVisible, renderablePorts]);

  useEffect(() => {
    if (!viewer) return;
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
      if (!picked?.id?.id?.startsWith("port-")) return;
      const entity = picked.id as Cesium.Entity;
      if (entity.label?.show) {
        (entity.label.show as Cesium.ConstantProperty).setValue(true);
      }
    }, CesiumRef.ScreenSpaceEventType.MOUSE_MOVE);

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(movement.position);
      if (picked?.id?.id?.startsWith("port-")) {
        const portId = picked.id.id.replace("port-", "");
        const port = useShipStore.getState().ports.get(portId);
        if (!port) return;
        selectPort(portId);
        setSelectedEntity({
          id: port.id,
          name: port.name,
          type: "port",
          category: port.type,
          description: `${port.country} (${port.unlocode})`,
          properties: {
            type: port.type,
            country: port.country,
            unlocode: port.unlocode,
            importance: port.importance,
          },
          coordinates: {
            latitude: port.latitude,
            longitude: port.longitude,
            altitude: 0,
          },
        });
      }
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
    };
  }, [selectPort, setSelectedEntity, viewer]);

  return null;
}
