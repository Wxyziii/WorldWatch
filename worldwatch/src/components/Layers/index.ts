export interface LayerPlaceholder {
  id: string;
  name: string;
}

export const LAYER_PLACEHOLDERS: LayerPlaceholder[] = [
  { id: "countryBorders", name: "Country Borders Layer" },
  { id: "aircraft", name: "Aircraft Layer" },
  { id: "ships", name: "Ships Layer" },
  { id: "satellites", name: "Satellites Layer" },
  { id: "naturalEvents", name: "Natural Events Layer" },
  { id: "newsConflicts", name: "News & Conflicts Layer" },
  { id: "infrastructure", name: "Infrastructure Layer" },
];

export { AircraftLayer } from "./AircraftLayer";
export { CountryBordersLayer } from "./CountryBordersLayer";

