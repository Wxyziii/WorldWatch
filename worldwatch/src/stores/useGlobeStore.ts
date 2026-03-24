"use client";

import type * as Cesium from "cesium";
import { create } from "zustand";
import { DEFAULT_FLY_TO_DURATION_SECONDS } from "@/lib/cesium.config";
import type {
  CameraPosition,
  CameraTarget,
  SelectedEntity,
} from "@/types/globe.types";

interface GlobeStore {
  viewer: Cesium.Viewer | null;
  setViewer: (viewer: Cesium.Viewer | null) => void;
  selectedEntity: SelectedEntity | null;
  setSelectedEntity: (entity: SelectedEntity | null) => void;
  cameraPosition: CameraPosition | null;
  setCameraPosition: (position: CameraPosition) => void;
  lastPickedCoordinate: CameraPosition | null;
  setLastPickedCoordinate: (coordinate: CameraPosition | null) => void;
  flyTo: (target: CameraTarget) => void;
}

export const useGlobeStore = create<GlobeStore>((set, get) => ({
  viewer: null,
  setViewer: (viewer) => set({ viewer }),
  selectedEntity: null,
  setSelectedEntity: (entity) => set({ selectedEntity: entity }),
  cameraPosition: null,
  setCameraPosition: (position) => set({ cameraPosition: position }),
  lastPickedCoordinate: null,
  setLastPickedCoordinate: (coordinate) =>
    set({ lastPickedCoordinate: coordinate }),
  flyTo: (target) => {
    const viewer = get().viewer;
    if (!viewer) return;
    const destinationCartographic = new (window.Cesium as typeof Cesium).Cartographic(
      ((target.destination.longitude ?? 0) * Math.PI) / 180,
      ((target.destination.latitude ?? 0) * Math.PI) / 180,
      target.destination.altitude ?? 0,
    );
    const destinationCartesian = viewer.scene.globe.ellipsoid.cartographicToCartesian(
      destinationCartographic,
    );
    if (!destinationCartesian) return;

    viewer.camera.flyTo({
      destination: destinationCartesian,
      duration: target.duration ?? DEFAULT_FLY_TO_DURATION_SECONDS,
      orientation: {
        heading: (target.destination.heading ?? 0) * (Math.PI / 180),
        pitch: (target.destination.pitch ?? -45) * (Math.PI / 180),
        roll: (target.destination.roll ?? 0) * (Math.PI / 180),
      },
    });
  },
}));

