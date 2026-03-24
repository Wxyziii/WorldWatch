"use client";

import { useMemo } from "react";
import { useGlobeStore } from "@/stores/useGlobeStore";

export function GlobeControls() {
  const camera = useGlobeStore((s) => s.cameraPosition);
  const flyTo = useGlobeStore((s) => s.flyTo);

  const zoomStep = useMemo(
    () =>
      camera?.altitude
        ? Math.max(5_000, Math.min(2_500_000, camera.altitude * 0.25))
        : 500_000,
    [camera?.altitude],
  );

  return (
    <div className="absolute bottom-20 right-4 z-20 flex flex-col gap-1">
      <button
        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-primary)] text-lg transition-all hover:bg-[var(--bg-tertiary)] hover:border-[var(--border-secondary)] active:scale-95"
        aria-label="Zoom in"
        onClick={() => {
          if (!camera) return;
          flyTo({
            destination: {
              ...camera,
              altitude: Math.max(2_000, camera.altitude - zoomStep),
            },
            duration: 0.5,
          });
        }}
      >
        +
      </button>
      <button
        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-primary)] text-lg transition-all hover:bg-[var(--bg-tertiary)] hover:border-[var(--border-secondary)] active:scale-95"
        aria-label="Zoom out"
        onClick={() => {
          if (!camera) return;
          flyTo({
            destination: {
              ...camera,
              altitude: camera.altitude + zoomStep,
            },
            duration: 0.5,
          });
        }}
      >
        −
      </button>
      <div className="h-1" />
      <button
        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-secondary)] text-sm transition-all hover:bg-[var(--bg-tertiary)] hover:border-[var(--border-secondary)] hover:text-[var(--text-primary)] active:scale-95"
        aria-label="Reset view"
        title="Reset to world view"
        onClick={() =>
          flyTo({
            destination: {
              latitude: 20,
              longitude: 0,
              altitude: 20_000_000,
              heading: 0,
              pitch: -90,
              roll: 0,
            },
            duration: 1,
          })
        }
      >
        🌍
      </button>
    </div>
  );
}

