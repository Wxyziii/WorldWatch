"use client";

import { useMemo } from "react";
import { useLayerStore } from "@/stores/useLayerStore";
import { useUIStore } from "@/stores/useUIStore";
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

  const categorizedLayers = useMemo(
    () =>
      Object.entries(categories).map(([categoryName, ids]) => ({
        categoryName,
        layers: ids.map((id) => layers[id]).filter(Boolean),
      })),
    [layers],
  );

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
                  {categoryLayers.map((layer) => (
                    <div
                      key={layer.id}
                      className="flex items-center justify-between rounded-md border border-dark-border bg-dark-bg px-3 py-2 transition-colors hover:bg-dark-surface"
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <p className="truncate text-sm font-medium text-dark-text">{layer.name}</p>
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
                  ))}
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
