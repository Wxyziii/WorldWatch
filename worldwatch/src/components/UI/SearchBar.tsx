"use client";

import { FormEvent, useMemo, useState } from "react";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";
import { searchNews } from "@/services/news.api";

interface Suggestion {
  id: string;
  label: string;
  kind: "coordinate" | "place" | "entity";
  latitude?: number;
  longitude?: number;
  altitude?: number;
}

const ENTITY_EXAMPLES = ["SK4412", "AAL221", "BAW123", "UAE35"];

function parseCoordinateInput(input: string): Suggestion | null {
  const match = input
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)(?:\s*[, ]\s*(-?\d+(?:\.\d+)?))?$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  const alt = match[3] ? Number(match[3]) : 500_000;
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return {
    id: `coord-${lat}-${lon}-${alt}`,
    label: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    kind: "coordinate",
    latitude: lat,
    longitude: lon,
    altitude: Number.isNaN(alt) ? 500_000 : alt,
  };
}

const kindIcons: Record<string, string> = {
  coordinate: "📍",
  place: "🏙️",
  entity: "✈️",
};

export function SearchBar() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const flyTo = useGlobeStore((s) => s.flyTo);
  const newsEvents = useNewsEventStore((s) => Array.from(s.events.values()));
  const setNewsEvents = useNewsEventStore((s) => s.setEvents);

  const suggestions = useMemo(() => {
    const results: Suggestion[] = [];
    const coordinateSuggestion = parseCoordinateInput(query);
    if (coordinateSuggestion) results.push(coordinateSuggestion);

      if (query.trim().length > 1) {
      ENTITY_EXAMPLES.filter((item) =>
        item.toLowerCase().includes(query.toLowerCase()),
      ).forEach((entityId) =>
        results.push({
          id: `entity-${entityId}`,
          label: entityId,
          kind: "entity",
        }),
      );

        if ("oslo".includes(query.toLowerCase())) {
          results.push({
            id: "place-oslo",
            label: "Oslo, Norway",
          kind: "place",
          latitude: 59.9139,
          longitude: 10.7522,
          altitude: 1_200_000,
          });
        }

        newsEvents
          .filter((event) => {
            const q = query.toLowerCase();
            return (
              event.title.toLowerCase().includes(q) ||
              event.location.toLowerCase().includes(q) ||
              event.source.toLowerCase().includes(q)
            );
          })
          .slice(0, 4)
          .forEach((event) =>
            results.push({
              id: `news-${event.id}`,
              label: `${event.title.slice(0, 42)}${event.title.length > 42 ? "…" : ""}`,
              kind: "entity",
              latitude: event.latitude,
              longitude: event.longitude,
              altitude: 700_000,
            }),
          );
      }

      return results.slice(0, 8);
  }, [newsEvents, query]);

  const focusSuggestion = (suggestion: Suggestion) => {
    if (typeof suggestion.latitude !== "number" || typeof suggestion.longitude !== "number") {
      return;
    }
    flyTo({
      destination: {
        latitude: suggestion.latitude,
        longitude: suggestion.longitude,
        altitude: suggestion.altitude ?? 1_000_000,
      },
    });
    setOpen(false);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const top = suggestions[0];
    if (top) focusSuggestion(top);
    if (query.trim().length > 1) {
      void searchNews(query.trim())
        .then((result) => setNewsEvents(result.events))
        .catch(() => {
          // Search fallback is the local suggestion list.
        });
    }
  };

  return (
    <div className="absolute left-1/2 top-4 z-30 w-full max-w-[600px] -translate-x-1/2 px-4">
      <div className="panel rounded-xl overflow-hidden shadow-lg">
        <form onSubmit={onSubmit}>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
              🔍
            </span>
            <input
              className="w-full border-0 bg-transparent py-3 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              value={query}
              placeholder="Search coordinates, places, or flights..."
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
            />
          </div>
        </form>
        {open && suggestions.length > 0 && (
          <div className="border-t border-[var(--border-primary)]">
            {suggestions.map((suggestion, index) => (
              <button
                key={suggestion.id}
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-tertiary)] ${
                  index === 0 ? "bg-[var(--bg-tertiary)]" : ""
                }`}
                onClick={() => focusSuggestion(suggestion)}
                type="button"
              >
                <span className="text-base">{kindIcons[suggestion.kind]}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[var(--text-primary)] truncate">{suggestion.label}</p>
                  <p className="text-xs text-[var(--text-muted)] capitalize">{suggestion.kind}</p>
                </div>
                {suggestion.latitude && (
                  <span className="text-xs text-[var(--text-muted)]">↗</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

