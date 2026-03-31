"use client";

import { useMemo } from "react";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { useUIStore } from "@/stores/useUIStore";
import { useAircraftStore } from "@/stores/useAircraftStore";
import { useShipStore } from "@/stores/useShipStore";
import { useSatelliteStore } from "@/stores/useSatelliteStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";
import { formatCoordinatePair } from "@/utils/coordinateFormatter";
import {
  getCardinalDirection,
  metersToFeet,
  msToKmh,
  msToKnots,
} from "@/types/aircraft.types";
import {
  getShipCardinalDirection,
  knotsToKmh,
  NAV_STATUS_LABEL,
  SHIP_TYPE_LABEL,
  type NavigationStatus,
  type ShipType,
} from "@/types/ship.types";
import { SATELLITE_CATEGORY_LABEL } from "@/types/satellite.types";

function formatRelativeTime(unixSeconds: number): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, nowSeconds - unixSeconds);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export function InfoPanel() {
  const infoPanelOpen = useUIStore((s) => s.infoPanelOpen);
  const toggleInfoPanel = useUIStore((s) => s.toggleInfoPanel);
  const selectedEntity = useGlobeStore((s) => s.selectedEntity);
  const coordinate = useGlobeStore((s) => s.lastPickedCoordinate);
  const selectedAircraftId = useAircraftStore((s) => s.selectedAircraftId);
  const getAircraft = useAircraftStore((s) => s.getAircraft);
  const selectedShipMmsi = useShipStore((s) => s.selectedShipMmsi);
  const getShip = useShipStore((s) => s.getShip);
  const selectedSatelliteId = useSatelliteStore((s) => s.selectedSatelliteId);
  const getSatellite = useSatelliteStore((s) => s.getSatellite);
  const selectedNewsId = useNewsEventStore((s) => s.selectedNewsId);
  const selectedConflictId = useNewsEventStore((s) => s.selectedConflictId);
  const getNewsEvent = useNewsEventStore((s) => s.getNewsEvent);
  const getConflictEvent = useNewsEventStore((s) => s.getConflictEvent);

  const selectedAircraft = useMemo(
    () => (selectedAircraftId ? getAircraft(selectedAircraftId) : null),
    [getAircraft, selectedAircraftId],
  );
  const selectedShip = useMemo(
    () => (selectedShipMmsi ? getShip(selectedShipMmsi) : null),
    [getShip, selectedShipMmsi],
  );
  const selectedSatellite = useMemo(
    () => (selectedSatelliteId ? getSatellite(selectedSatelliteId) : null),
    [getSatellite, selectedSatelliteId],
  );
  const selectedNews = useMemo(
    () => (selectedNewsId ? getNewsEvent(selectedNewsId) : null),
    [getNewsEvent, selectedNewsId],
  );
  const selectedConflict = useMemo(
    () => (selectedConflictId ? getConflictEvent(selectedConflictId) : null),
    [getConflictEvent, selectedConflictId],
  );

  return (
    <aside
      className={`absolute right-0 top-0 z-30 h-full transition-all duration-300 ease-out ${
        infoPanelOpen ? "w-[400px]" : "w-14"
      }`}
    >
      <div className="panel h-full flex flex-col rounded-none border-r-0 border-t-0 border-b-0">
        <div className="flex items-center justify-between border-b border-[var(--border-primary)] px-3 py-3">
          <button
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
            onClick={toggleInfoPanel}
            type="button"
            aria-label={infoPanelOpen ? "Collapse info panel" : "Expand info panel"}
          >
            {infoPanelOpen ? "▶" : "◀"}
          </button>
          {infoPanelOpen && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[var(--text-primary)]">Details</span>
              <div className="h-2 w-2 rounded-full bg-[var(--accent-blue)]" />
            </div>
          )}
        </div>

        {infoPanelOpen && (
          <div className="flex-1 overflow-y-auto p-3">
            {selectedAircraft ? (
              <div className="space-y-3 rounded-lg bg-[var(--bg-tertiary)] p-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Flight: {selectedAircraft.callsign ?? "Unknown"}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">ICAO24: {selectedAircraft.icao24}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Altitude: {Math.round(selectedAircraft.altitude)} m / {metersToFeet(selectedAircraft.altitude)} ft
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Speed: {msToKmh(selectedAircraft.velocity)} km/h ({msToKnots(selectedAircraft.velocity)} kn)
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Heading: {Math.round(selectedAircraft.heading)}° {getCardinalDirection(selectedAircraft.heading)}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Vertical Rate: {Math.round(selectedAircraft.verticalRate)} m/s{" "}
                  {selectedAircraft.verticalRate > 0
                    ? "(climbing)"
                    : selectedAircraft.verticalRate < 0
                      ? "(descending)"
                      : "(level)"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  On Ground: {selectedAircraft.onGround ? "yes" : "no"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Origin: {selectedAircraft.origin ?? selectedAircraft.originCountry}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Destination: {selectedAircraft.destination ?? "Unknown"}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Last Update: {formatRelativeTime(selectedAircraft.lastUpdate)}
                </p>
                <div className="rounded-md bg-[var(--bg-secondary)] p-2">
                  <p className="font-mono text-xs text-[var(--text-primary)]">
                    {formatCoordinatePair(
                      selectedAircraft.latitude,
                      selectedAircraft.longitude,
                      selectedAircraft.altitude,
                    )}
                  </p>
                </div>
              </div>
            ) : selectedShip ? (
              <div className="space-y-3 rounded-lg bg-[var(--bg-tertiary)] p-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{selectedShip.name}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Type: {SHIP_TYPE_LABEL[selectedShip.shipType]} • MMSI: {selectedShip.mmsi}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  IMO: {selectedShip.imo ?? "Unknown"} • Callsign: {selectedShip.callsign ?? "Unknown"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Status: {NAV_STATUS_LABEL[selectedShip.navStatus]}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Speed: {selectedShip.sog.toFixed(1)} kn ({knotsToKmh(selectedShip.sog)} km/h)
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Course: {Math.round(selectedShip.cog)}° {getShipCardinalDirection(selectedShip.cog)}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Heading: {selectedShip.heading === null ? "Unknown" : `${Math.round(selectedShip.heading)}°`}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Destination: {selectedShip.destination ?? "Unknown"} • ETA: {selectedShip.eta ?? "Unknown"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Length: {selectedShip.length ?? "Unknown"} m • Width: {selectedShip.width ?? "Unknown"} m
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Draught: {selectedShip.draught ?? "Unknown"} m
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Last Update: {formatRelativeTime(selectedShip.lastUpdate)}
                </p>
                <div className="rounded-md bg-[var(--bg-secondary)] p-2">
                  <p className="font-mono text-xs text-[var(--text-primary)]">
                    {formatCoordinatePair(selectedShip.latitude, selectedShip.longitude, 0)}
                  </p>
                </div>
              </div>
            ) : selectedSatellite ? (
              <div className="space-y-3 rounded-lg bg-[var(--bg-tertiary)] p-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{selectedSatellite.name}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  NORAD: {selectedSatellite.id} • Category: {SATELLITE_CATEGORY_LABEL[selectedSatellite.category]}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Altitude: {selectedSatellite.altitude ? `${Math.round(selectedSatellite.altitude)} km` : "Unknown"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Velocity: {selectedSatellite.velocity ? `${selectedSatellite.velocity.speed.toFixed(2)} km/s` : "Unknown"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Period: {selectedSatellite.period.toFixed(1)} min • Inclination: {selectedSatellite.inclination.toFixed(2)}°
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Apogee: {selectedSatellite.apogee.toFixed(1)} km • Perigee: {selectedSatellite.perigee.toFixed(1)} km
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  In Sunlight: {selectedSatellite.visibility ? "Yes" : "No"}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  TLE Epoch: {new Date(selectedSatellite.tle.epoch).toISOString()}
                </p>
                {selectedSatellite.position && (
                  <div className="rounded-md bg-[var(--bg-secondary)] p-2">
                    <p className="font-mono text-xs text-[var(--text-primary)]">
                      {formatCoordinatePair(
                        selectedSatellite.position.latitude,
                        selectedSatellite.position.longitude,
                        selectedSatellite.position.altitude * 1000,
                      )}
                    </p>
                  </div>
                )}
              </div>
            ) : selectedNews ? (
              <div className="space-y-3 rounded-lg bg-[var(--bg-tertiary)] p-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{selectedNews.title}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {selectedNews.source} • {selectedNews.location}, {selectedNews.country}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{selectedNews.description}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Sentiment: {selectedNews.sentiment.toFixed(2)} • Relevance: {selectedNews.relevanceScore}/100
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Published: {new Date(selectedNews.publishedAt).toISOString()}
                </p>
              </div>
            ) : selectedConflict ? (
              <div className="space-y-3 rounded-lg bg-[var(--bg-tertiary)] p-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{selectedConflict.title}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {selectedConflict.country} • {selectedConflict.location}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">Event type: {selectedConflict.eventType}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Actors: {selectedConflict.actors.join(", ") || "Unknown"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">Fatalities: {selectedConflict.fatalities}</p>
                {selectedConflict.notes && (
                  <p className="text-xs text-[var(--text-secondary)]">Notes: {selectedConflict.notes}</p>
                )}
              </div>
            ) : selectedEntity ? (
              <div className="rounded-lg bg-[var(--bg-tertiary)] p-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {selectedEntity.name ?? selectedEntity.id}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">ID: {selectedEntity.id}</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Type: {selectedEntity.type ?? "Unknown"}
                </p>
                {selectedEntity.description && (
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">{selectedEntity.description}</p>
                )}
                {selectedEntity.type === "ship" && (
                  <div className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
                    {selectedEntity.category && (
                      <p>
                        Ship Type: {SHIP_TYPE_LABEL[selectedEntity.category as ShipType] ?? selectedEntity.category}
                      </p>
                    )}
                    {typeof selectedEntity.properties?.navStatus === "string" && (
                      <p>
                        Status:{" "}
                        {NAV_STATUS_LABEL[selectedEntity.properties.navStatus as NavigationStatus] ??
                          selectedEntity.properties.navStatus}
                      </p>
                    )}
                  </div>
                )}
                {selectedEntity.type === "port" && (
                  <div className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
                    {selectedEntity.category && <p>Port Type: {selectedEntity.category}</p>}
                    {selectedEntity.properties?.unlocode && <p>UN/LOCODE: {String(selectedEntity.properties.unlocode)}</p>}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-tertiary)] p-6 text-center">
                <div className="text-2xl">🌍</div>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">No entity selected</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Click an aircraft, ship, satellite, news event, conflict, or hotspot for details.
                </p>
              </div>
            )}

            <div className="mt-4">
              <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                Last Clicked
              </h4>
              <div className="rounded-lg bg-[var(--bg-tertiary)] p-3">
                {coordinate ? (
                  <p className="font-mono text-xs text-[var(--text-primary)]">
                    {formatCoordinatePair(coordinate.latitude, coordinate.longitude, coordinate.altitude)}
                  </p>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">Click on globe to get coordinates</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
