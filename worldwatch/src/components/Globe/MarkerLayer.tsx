"use client";

import { useEffect, useRef } from "react";
import type * as Cesium from "cesium";
import type { MarkerDefinition } from "@/types/globe.types";
import { markerToEntityOptions } from "@/utils/cesiumHelpers";

interface MarkerLayerProps {
  viewer: Cesium.Viewer | null;
  markers: MarkerDefinition[];
  enabled?: boolean;
}

export function MarkerLayer({ viewer, markers, enabled = true }: MarkerLayerProps) {
  const dataSourceRef = useRef<Cesium.CustomDataSource | null>(null);
  const layerIdRef = useRef<string>(`marker-layer-${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    dataSourceRef.current = new CesiumRef.CustomDataSource(layerIdRef.current);
    dataSourceRef.current.clustering.enabled = true;
    dataSourceRef.current.clustering.pixelRange = 30;
    dataSourceRef.current.clustering.minimumClusterSize = 3;
    viewer.dataSources.add(dataSourceRef.current);

    return () => {
      if (dataSourceRef.current && viewer.dataSources.contains(dataSourceRef.current)) {
        viewer.dataSources.remove(dataSourceRef.current, true);
        dataSourceRef.current = null;
      }
    };
  }, [viewer]);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef || !dataSourceRef.current) return;

    dataSourceRef.current.show = enabled;
    dataSourceRef.current.entities.removeAll();
    if (enabled) {
      markers.forEach((marker) =>
        dataSourceRef.current?.entities.add(markerToEntityOptions(CesiumRef, marker)),
      );
    }
  }, [enabled, markers, viewer]);

  return null;
}

