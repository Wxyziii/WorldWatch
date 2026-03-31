"use client";

import { useEffect, useState } from "react";
import { useUIStore } from "@/stores/useUIStore";
import { useLayerStore } from "@/stores/useLayerStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";

const SPEEDS = [1, 2, 5, 10] as const;

export function Timeline() {
  const timelineOpen = useUIStore((s) => s.timelineOpen);
  const toggleTimeline = useUIStore((s) => s.toggleTimeline);
  const newsLayerVisible = useLayerStore((s) => s.layers.newsConflicts.visible);
  const setNewsFilters = useNewsEventStore((s) => s.setFilters);
  const filteredNewsCount = useNewsEventStore((s) => s.getFilteredEvents().length);

  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [value, setValue] = useState(100);
  const [mounted, setMounted] = useState(false);
  const [displayTime, setDisplayTime] = useState<string>("--");

  useEffect(() => {
    setMounted(true);
    setDisplayTime(new Date().toISOString());
  }, []);

  useEffect(() => {
    if (!mounted) return;
    setDisplayTime(new Date().toISOString());
  }, [mounted, playing, speed, value]);

  useEffect(() => {
    if (!newsLayerVisible) return;
    const now = Date.now();
    const start = now - (100 - value) * 24 * 60 * 60_000;
    setNewsFilters({ timeRange: [start, now] });
  }, [newsLayerVisible, setNewsFilters, value]);

  return (
    <section
      className={`panel absolute bottom-0 left-0 z-30 w-full transition-all duration-200 ${
        timelineOpen ? "h-32" : "h-10"
      }`}
    >
      <div className="flex items-center justify-between border-b border-dark-border px-3 py-1.5">
        <h2 className="text-sm font-semibold">Timeline</h2>
        <button className="btn h-7 px-2 py-0 text-xs" onClick={toggleTimeline} type="button">
          {timelineOpen ? "Hide" : "Show"}
        </button>
      </div>

      {timelineOpen ? (
        <div className="flex h-[calc(100%-36px)] flex-col justify-center gap-2 px-3">
          <input
            type="range"
            min={0}
            max={100}
            value={value}
            onChange={(e) => setValue(Number(e.target.value))}
            className="w-full accent-blue-500"
          />
            <div className="flex items-center justify-between text-xs text-dark-muted">
            <div className="flex items-center gap-2">
              <button
                className="btn h-7 px-2 py-0 text-xs"
                onClick={() => setPlaying((v) => !v)}
                type="button"
              >
                {playing ? "Pause" : "Play"}
              </button>
              <div className="flex items-center gap-1">
                {SPEEDS.map((option) => (
                  <button
                    key={option}
                    className={`rounded border px-2 py-1 ${
                      speed === option
                        ? "border-blue-400 bg-blue-500/20 text-blue-200"
                        : "border-dark-border text-dark-muted"
                    }`}
                    onClick={() => setSpeed(option)}
                    type="button"
                  >
                    {option}x
                  </button>
                ))}
              </div>
            </div>
            <div>Current: {displayTime}</div>
          </div>
          {newsLayerVisible && (
            <div className="text-[11px] text-dark-muted">News timeline filtered events: {filteredNewsCount}</div>
          )}
        </div>
      ) : null}
    </section>
  );
}

