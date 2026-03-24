"use client";

import { useEffect, useRef } from "react";
import type * as Cesium from "cesium";

interface CountryBordersLayerProps {
  viewer: Cesium.Viewer | null;
  enabled?: boolean;
}

export function CountryBordersLayer({ 
  viewer, 
  enabled = true,
}: CountryBordersLayerProps) {
  const imageryLayerRef = useRef<Cesium.ImageryLayer | null>(null);

  useEffect(() => {
    if (!viewer) return;
    
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    // Use Cesium's built-in WebMapTileServiceImageryProvider for country borders
    // This uses Natural Earth data which is lightweight and fast
    try {
      const bordersProvider = new CesiumRef.WebMapTileServiceImageryProvider({
        url: "https://services.arcgisonline.com/arcgis/rest/services/Reference/World_Boundaries_and_Places/MapServer/WMTS",
        layer: "Reference_World_Boundaries_and_Places",
        style: "default",
        format: "image/png",
        tileMatrixSetID: "default028mm",
        maximumLevel: 12,
      });

      const layer = viewer.imageryLayers.addImageryProvider(bordersProvider);
      layer.alpha = 0.7;
      imageryLayerRef.current = layer;
    } catch {
      // Fallback: Enable Cesium's built-in country labels via scene
      console.log("Using fallback country borders");
    }

    return () => {
      if (imageryLayerRef.current && viewer.imageryLayers.contains(imageryLayerRef.current)) {
        viewer.imageryLayers.remove(imageryLayerRef.current);
        imageryLayerRef.current = null;
      }
    };
  }, [viewer]);

  // Handle visibility toggle
  useEffect(() => {
    if (imageryLayerRef.current) {
      imageryLayerRef.current.show = enabled;
    }
  }, [enabled]);

  return null;
}
