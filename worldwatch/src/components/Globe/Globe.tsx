"use client";

import { useMemo } from "react";
import { useCesiumViewer } from "@/hooks/useCesiumViewer";
import { useCoordinatePicker } from "@/hooks/useCoordinatePicker";
import { useAircraftTracking } from "@/hooks/useAircraftTracking";
import { useShipTracking } from "@/hooks/useShipTracking";
import { useSatelliteTracking } from "@/hooks/useSatelliteTracking";
import { useNewsTracking } from "@/hooks/useNewsTracking";
import { useLayerStore } from "@/stores/useLayerStore";
import { useAircraftStore } from "@/stores/useAircraftStore";
import { useShipStore } from "@/stores/useShipStore";
import { useSatelliteStore } from "@/stores/useSatelliteStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";
import { GlobeControls } from "./GlobeControls";
import { MarkerLayer } from "./MarkerLayer";
import { AircraftLayer } from "@/components/Layers/AircraftLayer";
import { ShipLayer } from "@/components/Layers/ShipLayer";
import { PortLayer } from "@/components/Layers/PortLayer";
import { SatelliteLayer } from "@/components/Layers/SatelliteLayer";
import { NewsLayer } from "@/components/Layers/NewsLayer";
import { ConflictLayer } from "@/components/Layers/ConflictLayer";
import { HotspotLayer } from "@/components/Layers/HotspotLayer";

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

  useAircraftTracking();
  useShipTracking();
  useSatelliteTracking();
  useNewsTracking();

  const layers = useLayerStore((s) => s.layers);
  const aircraftCount = useAircraftStore((s) => s.aircraft.size);
  const isAircraftLoading = useAircraftStore((s) => s.isLoading);
  const aircraftError = useAircraftStore((s) => s.error);
  const isConnected = useAircraftStore((s) => s.isConnected);
  const shipCount = useShipStore((s) => s.ships.size);
  const shipConnected = useShipStore((s) => s.isConnected);
  const shipError = useShipStore((s) => s.error);
  const satelliteCount = useSatelliteStore((s) => s.satellites.size);
  const satelliteError = useSatelliteStore((s) => s.error);
  const newsCount = useNewsEventStore((s) => s.events.size);
  const conflictCount = useNewsEventStore((s) => s.conflicts.size);
  const newsConnected = useNewsEventStore((s) => s.isConnected);

  const placeholderMarkers = useMemo(
    () => [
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

      <AircraftLayer viewer={viewer} />
      <ShipLayer viewer={viewer} />
      <PortLayer viewer={viewer} />
      <SatelliteLayer viewer={viewer} />
      <NewsLayer viewer={viewer} />
      <ConflictLayer viewer={viewer} />
      <HotspotLayer viewer={viewer} />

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
            <div
              className={`h-2 w-2 rounded-full ${isConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`}
            />
            <span className="text-xs text-dark-muted">
              {isConnected ? "Live aircraft stream" : "Polling aircraft"}
            </span>
          </div>
          <div className="h-4 w-px bg-dark-border" />
          {layers.aircraft.visible ? (
            isAircraftLoading ? (
              <span className="text-xs text-dark-muted">Loading...</span>
            ) : aircraftError ? (
              <span className="text-xs text-red-300">Aircraft error</span>
            ) : (
              <span className="text-xs text-dark-muted">{aircraftCount} aircraft</span>
            )
          ) : (
            <span className="text-xs text-dark-muted">Aircraft layer hidden</span>
          )}
          <div className="h-4 w-px bg-dark-border" />
          {layers.ships.visible ? (
            shipError ? (
              <span className="text-xs text-red-300">Ship error</span>
            ) : (
              <span className="text-xs text-dark-muted">
                {shipConnected ? "Live ships" : "Polling ships"} • {shipCount} ships
              </span>
            )
          ) : (
            <span className="text-xs text-dark-muted">Ships layer hidden</span>
          )}
          <div className="h-4 w-px bg-dark-border" />
          {layers.satellites.visible ? (
            satelliteError ? (
              <span className="text-xs text-red-300">Satellite error</span>
            ) : (
              <span className="text-xs text-dark-muted">{satelliteCount} satellites</span>
            )
          ) : (
            <span className="text-xs text-dark-muted">Satellites layer hidden</span>
          )}
          <div className="h-4 w-px bg-dark-border" />
          {layers.newsConflicts.visible ? (
            <span className="text-xs text-dark-muted">
              {newsConnected ? "Live news" : "Polling news"} • {newsCount} news • {conflictCount} conflicts
            </span>
          ) : (
            <span className="text-xs text-dark-muted">News/conflicts hidden</span>
          )}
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
