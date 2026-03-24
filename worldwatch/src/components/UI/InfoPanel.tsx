"use client";

import { useGlobeStore } from "@/stores/useGlobeStore";
import { useUIStore } from "@/stores/useUIStore";
import { formatCoordinatePair } from "@/utils/coordinateFormatter";

export function InfoPanel() {
  const infoPanelOpen = useUIStore((s) => s.infoPanelOpen);
  const toggleInfoPanel = useUIStore((s) => s.toggleInfoPanel);
  const selectedEntity = useGlobeStore((s) => s.selectedEntity);
  const coordinate = useGlobeStore((s) => s.lastPickedCoordinate);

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
            <div className="mb-3 grid grid-cols-3 gap-2 rounded-lg bg-[var(--bg-tertiary)] p-1 text-xs">
              <button className="rounded-md bg-[var(--accent-blue)] px-2 py-1 text-white" type="button">
                Selection
              </button>
              <button
                className="rounded-md px-2 py-1 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)]"
                type="button"
              >
                Coordinates
              </button>
              <button
                className="rounded-md px-2 py-1 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)]"
                type="button"
              >
                Metadata
              </button>
            </div>

            {selectedEntity ? (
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

                {selectedEntity.coordinates && (
                  <div className="mt-3 rounded-md bg-[var(--bg-secondary)] p-3">
                    <p className="text-xs text-[var(--text-muted)]">Coordinates</p>
                    <p className="mt-1 font-mono text-xs text-[var(--text-primary)]">
                      {formatCoordinatePair(
                        selectedEntity.coordinates.latitude,
                        selectedEntity.coordinates.longitude,
                        selectedEntity.coordinates.altitude,
                      )}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-tertiary)] p-6 text-center">
                <div className="text-2xl">🎯</div>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">No selection</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Click a marker or position on the globe to view details.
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

