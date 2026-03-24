"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type * as Cesium from "cesium";
import { useGlobeStore } from "@/stores/useGlobeStore";
import {
  CESIUM_ION_TOKEN,
  DEFAULT_CAMERA_POSITION,
} from "@/lib/cesium.config";
import { cameraPositionFromViewer } from "@/utils/cesiumHelpers";

interface UseCesiumViewerResult {
  containerRef: React.RefObject<HTMLDivElement>;
  viewer: Cesium.Viewer | null;
  isReady: boolean;
  error: string | null;
}

export function useCesiumViewer(): UseCesiumViewerResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const [viewer, setViewerLocal] = useState<Cesium.Viewer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setViewer = useGlobeStore((s) => s.setViewer);
  const setCameraPosition = useGlobeStore((s) => s.setCameraPosition);

  useEffect(() => {
    let disposed = false;
    let removeCameraListener: (() => void) | null = null;

    async function init() {
      if (!containerRef.current || viewerRef.current) return;

      try {
        const CesiumRef = (await import("cesium")) as typeof Cesium;
        if (disposed) return;

        const envBaseUrl = process.env.NEXT_PUBLIC_CESIUM_BASE_URL ?? "/cesium";
        const safeBaseUrl = envBaseUrl.startsWith("/") ? envBaseUrl : "/cesium";
        const normalizedBaseUrl = safeBaseUrl.replace(/\/+$/, "");

        (window as unknown as { Cesium: typeof Cesium }).Cesium = CesiumRef;
        (window as unknown as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL =
          normalizedBaseUrl;

        const hasIonToken = CESIUM_ION_TOKEN.trim().length > 0;
        if (hasIonToken) {
          CesiumRef.Ion.defaultAccessToken = CESIUM_ION_TOKEN;
        }

        const darkBaseLayerProvider = new CesiumRef.UrlTemplateImageryProvider({
          url: "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
          credit: "©OpenStreetMap, ©CARTO",
          maximumLevel: 19,
        });

        const getLocalImageryProvider = () =>
          CesiumRef.TileMapServiceImageryProvider.fromUrl(
            `${normalizedBaseUrl}/Assets/Textures/NaturalEarthII`,
          );

        let imageryProvider: Cesium.ImageryProvider;
        let usingHighResImagery = true;

        try {
          imageryProvider = darkBaseLayerProvider;
        } catch (imageryError) {
          console.warn(
            "Failed to load dark imagery provider, falling back to local imagery.",
            imageryError,
          );
          imageryProvider = await getLocalImageryProvider();
          usingHighResImagery = false;
        }

        const viewerOptions: Cesium.Viewer.ConstructorOptions = {
          baseLayer: new CesiumRef.ImageryLayer(imageryProvider),
          animation: false,
          baseLayerPicker: false,
          fullscreenButton: false,
          geocoder: false,
          homeButton: false,
          infoBox: false,
          sceneModePicker: false,
          selectionIndicator: false,
          timeline: false,
          navigationHelpButton: false,
          shouldAnimate: true,
          useBrowserRecommendedResolution: false,
          msaaSamples: 4,
          skyAtmosphere: false,
          skyBox: false,
        };

        if (hasIonToken) {
          viewerOptions.terrain = CesiumRef.Terrain.fromWorldTerrain({
            requestVertexNormals: true,
            requestWaterMask: true,
          });
        } else {
          viewerOptions.globe = new CesiumRef.Globe(CesiumRef.Ellipsoid.WGS84);
        }

        // Guard against duplicate canvases in React StrictMode re-mount cycle.
        containerRef.current.innerHTML = "";

        const createdViewer = new CesiumRef.Viewer(containerRef.current, viewerOptions);
        if (disposed) {
          createdViewer.destroy();
          return;
        }
        viewerRef.current = createdViewer;

        if (createdViewer.scene.moon) {
          createdViewer.scene.moon.show = false;
        }

        const cappedResolutionScale = Math.min(
          2,
          Math.max(1, window.devicePixelRatio || 1),
        );
        createdViewer.resolutionScale = cappedResolutionScale;

        const globe = createdViewer.scene.globe;
        globe.depthTestAgainstTerrain = true;
        globe.preloadAncestors = true;
        globe.preloadSiblings = true;
        globe.tileCacheSize = usingHighResImagery ? 1200 : 700;
        globe.maximumScreenSpaceError = usingHighResImagery ? 1.5 : 2.5;

        createdViewer.camera.setView({
          destination: CesiumRef.Cartesian3.fromDegrees(
            DEFAULT_CAMERA_POSITION.longitude,
            DEFAULT_CAMERA_POSITION.latitude,
            DEFAULT_CAMERA_POSITION.altitude,
          ),
          orientation: {
            heading: CesiumRef.Math.toRadians(DEFAULT_CAMERA_POSITION.heading ?? 0),
            pitch: CesiumRef.Math.toRadians(DEFAULT_CAMERA_POSITION.pitch ?? -90),
            roll: CesiumRef.Math.toRadians(DEFAULT_CAMERA_POSITION.roll ?? 0),
          },
        });

        const updateCameraState = () => {
          if (!viewerRef.current) return;
          setCameraPosition(cameraPositionFromViewer(viewerRef.current));
        };

        createdViewer.camera.moveEnd.addEventListener(updateCameraState);
        removeCameraListener = () => {
          createdViewer.camera.moveEnd.removeEventListener(updateCameraState);
        };
        updateCameraState();

        setViewerLocal(createdViewer);
        setViewer(createdViewer);
      } catch (initError) {
        if (disposed) return;
        const msg =
          initError instanceof Error ? initError.message : "Failed to initialize Cesium.";
        setError(msg);
      }
    }

    void init();

    return () => {
      disposed = true;
      if (removeCameraListener) {
        removeCameraListener();
      }
      if (viewerRef.current) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
      setViewer(null);
      setViewerLocal(null);
    };
  }, [setCameraPosition, setViewer]);

  return useMemo(
    () => ({
      containerRef,
      viewer,
      isReady: Boolean(viewer) && !error,
      error,
    }),
    [error, viewer],
  );
}

