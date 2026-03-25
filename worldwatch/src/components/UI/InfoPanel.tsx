"use client";

import { useMemo } from "react";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { useUIStore } from "@/stores/useUIStore";
import { useAircraftStore } from "@/stores/useAircraftStore";
import { formatCoordinatePair } from "@/utils/coordinateFormatter";
import {
  getCardinalDirection,
  metersToFeet,
  msToKmh,
  msToKnots,
} from "@/types/aircraft.types";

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

  const selectedAircraft = useMemo(
    () => (selectedAircraftId ? getAircraft(selectedAircraftId) : null),
    [getAircraft, selectedAircraftId],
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
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-tertiary)] p-6 text-center">
                <div className="text-2xl">✈️</div>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">No aircraft selected</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Click an aircraft icon to view live flight details.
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
