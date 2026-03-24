export type LayerId =
  | "aircraft"
  | "ships"
  | "satellites"
  | "naturalEvents"
  | "newsConflicts"
  | "infrastructure";

export interface LayerConfig {
  id: LayerId;
  name: string;
  category: "Tracking" | "Events" | "Infrastructure";
  visible: boolean;
  description: string;
}

export const DEFAULT_LAYERS: Record<LayerId, LayerConfig> = {
  aircraft: {
    id: "aircraft",
    name: "Aircraft",
    category: "Tracking",
    visible: true,
    description: "Tracked flights and transponder entities.",
  },
  ships: {
    id: "ships",
    name: "Ships",
    category: "Tracking",
    visible: false,
    description: "Maritime vessels and AIS entities.",
  },
  satellites: {
    id: "satellites",
    name: "Satellites",
    category: "Tracking",
    visible: false,
    description: "Orbital objects and space assets.",
  },
  naturalEvents: {
    id: "naturalEvents",
    name: "Natural Events",
    category: "Events",
    visible: true,
    description: "Earthquakes, storms, fires, and hazards.",
  },
  newsConflicts: {
    id: "newsConflicts",
    name: "News & Conflicts",
    category: "Events",
    visible: false,
    description: "Geocoded incidents from global reporting.",
  },
  infrastructure: {
    id: "infrastructure",
    name: "Infrastructure",
    category: "Infrastructure",
    visible: false,
    description: "Airports, ports, power facilities, and more.",
  },
};

