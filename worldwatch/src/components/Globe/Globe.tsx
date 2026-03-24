"use client";

import { useMemo } from "react";
import { useCesiumViewer } from "@/hooks/useCesiumViewer";
import { useCoordinatePicker } from "@/hooks/useCoordinatePicker";
import { useLayerStore } from "@/stores/useLayerStore";
import { GlobeControls } from "./GlobeControls";
import { MarkerLayer } from "./MarkerLayer";

export function Globe() {
  const { containerRef, viewer, error } = useCesiumViewer();
  const {
    contextMenuOpen,
    contextMenuX,
    contextMenuY,
    closeContextMenu,
    copyCoordinates,
    addMarkerAtCoordinate,
  } = useCoordinatePicker(viewer);

  const layers = useLayerStore((s) => s.layers);

  const placeholderMarkers = useMemo(
    () => [
      {
        id: "tracking-demo-aircraft",
        type: "billboard" as const,
        latitude: 59.9139,
        longitude: 10.7522,
        text: "Demo aircraft",
      },
      {
        id: "events-demo",
        type: "label" as const,
        latitude: 35.6762,
        longitude: 139.6503,
        text: "Event cluster",
        color: "#f59e0b",
      },
      {
        id: "infra-demo",
        type: "point" as const,
        latitude: 40.7128,
        longitude: -74.006,
        color: "#22c55e",
      },
    ],
    [],
  );

  return (
    <div className="relative h-full w-full bg-[var(--bg-primary)]">
      <div ref={containerRef} className="absolute inset-0 h-full w-full overflow-hidden" />

      {error && (
        <div className="absolute left-1/2 top-16 z-40 -translate-x-1/2">
          <div className="rounded-lg border border-[var(--accent-red)] bg-[var(--accent-red)]/10 px-4 py-2 text-sm text-[var(--accent-red)]">
            Cesium initialization error: {error}
          </div>
        </div>
      )}

      <MarkerLayer
        viewer={viewer}
        markers={placeholderMarkers.filter((marker) => marker.id.includes("tracking"))}
        enabled={layers.aircraft.visible || layers.ships.visible || layers.satellites.visible}
      />

      <MarkerLayer
        viewer={viewer}
        markers={placeholderMarkers.filter((marker) => marker.id.includes("events"))}
        enabled={layers.naturalEvents.visible || layers.newsConflicts.visible}
      />

      <MarkerLayer
        viewer={viewer}
        markers={placeholderMarkers.filter((marker) => marker.id.includes("infra"))}
        enabled={layers.infrastructure.visible}
      />

      <GlobeControls />

      <div className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2">
        <div className="flex items-center gap-3 rounded-full border border-dark-border bg-dark-surface px-4 py-2 shadow-lg">
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-dark-muted">Ready</span>
          </div>
          <div className="h-4 w-px bg-dark-border" />
          <span className="text-xs text-dark-muted">Click globe for coordinates</span>
        </div>
      </div>

      {contextMenuOpen && (
        <div
          className="absolute z-50 min-w-48 overflow-hidden rounded-lg border border-dark-border bg-dark-surface shadow-xl"
          style={{ left: contextMenuX, top: contextMenuY }}
          onMouseLeave={closeContextMenu}
        >
          <button
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-dark-text transition-colors hover:bg-dark-bg"
            onClick={copyCoordinates}
            type="button"
          >
            Copy coordinates
          </button>
          <button
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-dark-text transition-colors hover:bg-dark-bg"
            onClick={addMarkerAtCoordinate}
            type="button"
          >
            Add marker
          </button>
        </div>
      )}
    </div>
  );
}
