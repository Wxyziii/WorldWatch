import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_LAYERS,
  type LayerConfig,
  type LayerId,
} from "@/types/layer.types";

interface LayerStore {
  layers: Record<LayerId, LayerConfig>;
  toggleLayer: (layerId: LayerId) => void;
  setLayerVisibility: (layerId: LayerId, visible: boolean) => void;
  resetLayers: () => void;
}

export const useLayerStore = create<LayerStore>()(
  persist(
    (set) => ({
      layers: DEFAULT_LAYERS,
      toggleLayer: (layerId) =>
        set((state) => ({
          layers: {
            ...state.layers,
            [layerId]: {
              ...state.layers[layerId],
              visible: !state.layers[layerId].visible,
            },
          },
        })),
      setLayerVisibility: (layerId, visible) =>
        set((state) => ({
          layers: {
            ...state.layers,
            [layerId]: {
              ...state.layers[layerId],
              visible,
            },
          },
        })),
      resetLayers: () => set({ layers: DEFAULT_LAYERS }),
    }),
    {
      name: "worldwatch-layer-store",
      version: 2, // Bump version to reset old persisted state
      migrate: () => ({ layers: DEFAULT_LAYERS }), // Always use defaults on version change
    },
  ),
);

