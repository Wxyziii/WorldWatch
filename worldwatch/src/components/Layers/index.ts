export interface LayerPlaceholder {
  id: string;
  name: string;
}

export const LAYER_PLACEHOLDERS: LayerPlaceholder[] = [
  { id: "aircraft", name: "Aircraft Layer" },
  { id: "ships", name: "Ships Layer" },
  { id: "satellites", name: "Satellites Layer" },
  { id: "naturalEvents", name: "Natural Events Layer" },
  { id: "newsConflicts", name: "News & Conflicts Layer" },
  { id: "infrastructure", name: "Infrastructure Layer" },
];

export { AircraftLayer } from "./AircraftLayer";
export { ShipLayer } from "./ShipLayer";
export { PortLayer } from "./PortLayer";
export { NewsLayer } from "./NewsLayer";
export { ConflictLayer } from "./ConflictLayer";
export { HotspotLayer } from "./HotspotLayer";
export { SatelliteLayer } from "./SatelliteLayer";

