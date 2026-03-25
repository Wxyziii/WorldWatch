"use client";

import { useMemo, useState } from "react";
import { useLayerStore } from "@/stores/useLayerStore";
import { useUIStore } from "@/stores/useUIStore";
import { useAircraftStore } from "@/stores/useAircraftStore";
import type { LayerId } from "@/types/layer.types";

const categories: Record<string, LayerId[]> = {
  Tracking: ["aircraft", "ships", "satellites"],
  Events: ["naturalEvents", "newsConflicts"],
  Infrastructure: ["infrastructure"],
};

const categoryIcons: Record<string, string> = {
  Tracking: "🛰️",
  Events: "📰",
  Infrastructure: "🏭",
};

export function Sidebar() {
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const layers = useLayerStore((s) => s.layers);
  const toggleLayer = useLayerStore((s) => s.toggleLayer);

  const aircraftFilters = useAircraftStore((s) => s.filters);
  const setAircraftFilters = useAircraftStore((s) => s.setFilters);
  const aircraftCount = useAircraftStore((s) => s.aircraft.size);
  const filteredCount = useAircraftStore((s) => s.getFilteredAircraftList().length);
  const showTrails = useAircraftStore((s) => s.showTrails);
  const setShowTrails = useAircraftStore((s) => s.setShowTrails);

  const categorizedLayers = useMemo(
    () =>
      Object.entries(categories).map(([categoryName, ids]) => ({
        categoryName,
        layers: ids.map((id) => layers[id]).filter(Boolean),
      })),
    [layers],
  );

  const [showAircraftFilters, setShowAircraftFilters] = useState(false);
  const visibleLayerCount = Object.values(layers).filter((layer) => layer.visible).length;

  return (
    <aside
      className={`absolute left-0 top-0 z-30 h-full transition-all duration-300 ease-out ${
        sidebarOpen ? "w-[300px]" : "w-14"
      }`}
    >
      <div className="panel h-full flex flex-col rounded-none border-l-0 border-t-0 border-b-0">
        <div className="flex items-center justify-between border-b border-dark-border px-3 py-3">
          {sidebarOpen && (
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-dark-accent" />
              <span className="text-sm font-semibold text-dark-text">Layers</span>
            </div>
          )}
          <button
            className="flex h-8 w-8 items-center justify-center rounded-md text-dark-muted transition-colors hover:bg-dark-surface hover:text-dark-text"
            onClick={toggleSidebar}
            type="button"
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {sidebarOpen ? "◀" : "▶"}
          </button>
        </div>

        {sidebarOpen && (
          <div className="flex-1 overflow-y-auto p-3">
            {categorizedLayers.map(({ categoryName, layers: categoryLayers }) => (
              <div key={categoryName} className="mb-3">
                <div className="mb-2 flex items-center gap-2 px-2">
                  <span className="text-sm">{categoryIcons[categoryName] ?? "•"}</span>
                  <span className="text-xs font-medium uppercase tracking-wide text-dark-muted">
                    {categoryName}
                  </span>
                </div>

                <div className="space-y-2">
                  {categoryLayers.map((layer) => {
                    const isAircraft = layer.id === "aircraft";
                    return (
                      <div
                        key={layer.id}
                        className="rounded-md border border-dark-border bg-dark-bg px-3 py-2 transition-colors hover:bg-dark-surface"
                      >
                        <div className="flex items-center justify-between">
                          <div className="min-w-0 flex-1 pr-3">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-medium text-dark-text">{layer.name}</p>
                              {isAircraft && layer.visible && (
                                <span className="rounded bg-dark-surface px-1.5 py-0.5 text-[10px] text-dark-muted">
                                  {filteredCount}/{aircraftCount}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-dark-muted">{layer.description}</p>
                          </div>
                          <label className="relative inline-flex cursor-pointer items-center">
                            <input
                              type="checkbox"
                              checked={layer.visible}
                              onChange={() => toggleLayer(layer.id)}
                              className="peer sr-only"
                              aria-label={`Toggle ${layer.name}`}
                            />
                            <div className="h-6 w-11 rounded-full border border-dark-border bg-dark-surface transition-colors peer-checked:border-dark-accent peer-checked:bg-dark-accent" />
                            <span className="pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform peer-checked:translate-x-5" />
                          </label>
                        </div>

                        {isAircraft && layer.visible && (
                          <div className="mt-2 space-y-2 border-t border-dark-border pt-2">
                            <div className="flex items-center justify-between rounded bg-dark-surface px-2 py-1">
                              <span className="text-xs text-dark-muted">Trails</span>
                              <label className="relative inline-flex cursor-pointer items-center">
                                <input
                                  type="checkbox"
                                  checked={showTrails}
                                  onChange={(event) => setShowTrails(event.target.checked)}
                                  className="peer sr-only"
                                />
                                <div className="h-5 w-9 rounded-full bg-dark-bg transition-colors peer-checked:bg-dark-accent" />
                                <span className="pointer-events-none absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform peer-checked:translate-x-4" />
                              </label>
                            </div>

                            <button
                              className="w-full rounded bg-dark-surface px-2 py-1 text-left text-xs text-dark-muted transition-colors hover:text-dark-text"
                              onClick={() => setShowAircraftFilters((prev) => !prev)}
                              type="button"
                            >
                              {showAircraftFilters ? "Hide aircraft filters ▲" : "Show aircraft filters ▼"}
                            </button>

                            {showAircraftFilters && (
                              <div className="space-y-2 rounded bg-dark-surface p-2">
                                <div>
                                  <label className="mb-1 block text-xs text-dark-muted">Callsign</label>
                                  <input
                                    type="text"
                                    className="input text-xs"
                                    value={aircraftFilters.callsignSearch}
                                    onChange={(event) =>
                                      setAircraftFilters({ callsignSearch: event.target.value })
                                    }
                                    placeholder="e.g. KLM, DAL"
                                  />
                                </div>

                                <div>
                                  <label className="mb-1 block text-xs text-dark-muted">
                                    Altitude: {aircraftFilters.altitudeMin}m - {aircraftFilters.altitudeMax}m
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="range"
                                      min={0}
                                      max={15000}
                                      step={500}
                                      value={aircraftFilters.altitudeMin}
                                      onChange={(event) =>
                                        setAircraftFilters({ altitudeMin: Number(event.target.value) })
                                      }
                                      className="w-full accent-blue-500"
                                    />
                                    <input
                                      type="range"
                                      min={0}
                                      max={50000}
                                      step={1000}
                                      value={aircraftFilters.altitudeMax}
                                      onChange={(event) =>
                                        setAircraftFilters({ altitudeMax: Number(event.target.value) })
                                      }
                                      className="w-full accent-blue-500"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="mb-1 block text-xs text-dark-muted">
                                    Speed: {aircraftFilters.speedMin}km/h - {aircraftFilters.speedMax}km/h
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="range"
                                      min={0}
                                      max={1000}
                                      step={50}
                                      value={aircraftFilters.speedMin}
                                      onChange={(event) =>
                                        setAircraftFilters({ speedMin: Number(event.target.value) })
                                      }
                                      className="w-full accent-blue-500"
                                    />
                                    <input
                                      type="range"
                                      min={0}
                                      max={2000}
                                      step={50}
                                      value={aircraftFilters.speedMax}
                                      onChange={(event) =>
                                        setAircraftFilters({ speedMax: Number(event.target.value) })
                                      }
                                      className="w-full accent-blue-500"
                                    />
                                  </div>
                                </div>

                                <label className="flex items-center gap-2 text-xs text-dark-muted">
                                  <input
                                    type="checkbox"
                                    checked={aircraftFilters.onGroundOnly}
                                    onChange={(event) =>
                                      setAircraftFilters({
                                        onGroundOnly: event.target.checked,
                                        airborneOnly: false,
                                      })
                                    }
                                    className="h-3 w-3 accent-blue-500"
                                  />
                                  On ground only
                                </label>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {sidebarOpen && (
          <div className="border-t border-dark-border px-3 py-2 text-xs text-dark-muted">
            {visibleLayerCount} layers visible
          </div>
        )}
      </div>
    </aside>
  );
}
