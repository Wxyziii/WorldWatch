"use client";

import { useEffect, useState } from "react";
import type * as Cesium from "cesium";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { pickCoordinateFromCanvas } from "@/utils/cesiumHelpers";

interface CoordinatePickerState {
  contextMenuOpen: boolean;
  contextMenuX: number;
  contextMenuY: number;
}

export function useCoordinatePicker(viewer: Cesium.Viewer | null) {
  const [menuState, setMenuState] = useState<CoordinatePickerState>({
    contextMenuOpen: false,
    contextMenuX: 0,
    contextMenuY: 0,
  });

  const setSelectedEntity = useGlobeStore((s) => s.setSelectedEntity);
  const setLastPickedCoordinate = useGlobeStore((s) => s.setLastPickedCoordinate);

  useEffect(() => {
    if (!viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    const handler = viewer.screenSpaceEventHandler;

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = pickCoordinateFromCanvas(viewer, movement.position);
      if (picked) {
        setLastPickedCoordinate({
          latitude: picked.latitude,
          longitude: picked.longitude,
          altitude: picked.altitude,
        });
      }

      const selected = viewer.scene.pick(movement.position);
      if (selected && selected.id) {
        const entity = selected.id as Cesium.Entity;
        const id = entity.id ?? "unknown";
        setSelectedEntity({
          id: String(id),
          name: entity.name ?? String(id),
          type: "entity",
          description:
            typeof entity.description === "string" ? entity.description : "",
        });
      } else {
        setSelectedEntity(null);
      }
    }, CesiumRef.ScreenSpaceEventType.LEFT_CLICK);

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = pickCoordinateFromCanvas(viewer, movement.position);
      if (picked) {
        setLastPickedCoordinate({
          latitude: picked.latitude,
          longitude: picked.longitude,
          altitude: picked.altitude,
        });
      }
      setMenuState({
        contextMenuOpen: true,
        contextMenuX: movement.position.x,
        contextMenuY: movement.position.y,
      });
    }, CesiumRef.ScreenSpaceEventType.RIGHT_CLICK);

    return () => {
      handler.removeInputAction(CesiumRef.ScreenSpaceEventType.LEFT_CLICK);
      handler.removeInputAction(CesiumRef.ScreenSpaceEventType.RIGHT_CLICK);
    };
  }, [setLastPickedCoordinate, setSelectedEntity, viewer]);

  const closeContextMenu = () =>
    setMenuState((prev) => ({ ...prev, contextMenuOpen: false }));

  const copyCoordinates = async () => {
    const coordinate = useGlobeStore.getState().lastPickedCoordinate;
    if (!coordinate) return;
    const text = `${coordinate.latitude.toFixed(6)},${coordinate.longitude.toFixed(6)},${coordinate.altitude.toFixed(2)}`;
    if (typeof navigator.clipboard?.writeText !== "function") {
      return;
    }
    await navigator.clipboard.writeText(text);
    closeContextMenu();
  };

  const addMarkerAtCoordinate = () => {
    const coordinate = useGlobeStore.getState().lastPickedCoordinate;
    if (!coordinate || !viewer) return;
    const CesiumRef = window.Cesium as typeof Cesium | undefined;
    if (!CesiumRef) return;

    viewer.entities.add({
      id: `manual-marker-${Date.now()}`,
      position: CesiumRef.Cartesian3.fromDegrees(
        coordinate.longitude,
        coordinate.latitude,
        coordinate.altitude,
      ),
      point: {
        pixelSize: 10,
        color: CesiumRef.Color.fromCssColorString("#3b82f6"),
        outlineColor: CesiumRef.Color.WHITE,
        outlineWidth: 2,
      },
      label: {
        text: "Custom Marker",
        fillColor: CesiumRef.Color.WHITE,
        outlineColor: CesiumRef.Color.BLACK,
        outlineWidth: 2,
        style: CesiumRef.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new CesiumRef.Cartesian2(0, -16),
      },
    });
    closeContextMenu();
  };

  return {
    ...menuState,
    closeContextMenu,
    copyCoordinates,
    addMarkerAtCoordinate,
  };
}

