"use client";

import { useCallback, useEffect, useRef } from "react";
import { useAircraftStore } from "@/stores/useAircraftStore";
import { useLayerStore } from "@/stores/useLayerStore";
import { useGlobeStore } from "@/stores/useGlobeStore";
import { fetchAllAircraft, getBoundsFromCamera } from "@/services/aircraft.api";
import {
  connectAircraftSocket,
  disconnectAircraftSocket,
  isAircraftSocketConnected,
} from "@/services/websocket";

const POLL_INTERVAL_MS = 30_000;
const CLEANUP_INTERVAL_MS = 60_000;
const STALE_THRESHOLD_MS = 5 * 60 * 1000;
const CAMERA_REFETCH_DEBOUNCE_MS = 30_000;

export function useAircraftTracking() {
  const aircraftLayerVisible = useLayerStore((s) => s.layers.aircraft.visible);
  const setAircraft = useAircraftStore((s) => s.setAircraft);
  const setLoading = useAircraftStore((s) => s.setLoading);
  const setError = useAircraftStore((s) => s.setError);
  const setConnected = useAircraftStore((s) => s.setConnected);
  const cleanupStaleAircraft = useAircraftStore((s) => s.cleanupStaleAircraft);
  const clearAircraft = useAircraftStore((s) => s.clearAircraft);
  const cameraPosition = useGlobeStore((s) => s.cameraPosition);

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const cleanupIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isPollingRef = useRef(false);
  const lastBoundsRef = useRef<string | null>(null);
  const lastFetchAtRef = useRef<number>(0);

  const fetchAircraft = useCallback(async () => {
    if (isPollingRef.current) return;
    if (!cameraPosition) return;
    if (isAircraftSocketConnected()) return;

    const now = Date.now();
    if (now - lastFetchAtRef.current < 10_000) return;

    isPollingRef.current = true;

    try {
      setLoading(true);
      setError(null);

      // Always use bounding box based on camera view
      const bounds = getBoundsFromCamera(
        cameraPosition.latitude,
        cameraPosition.longitude,
        cameraPosition.altitude,
      );

      // Track bounds to detect significant camera movement
      const boundsKey = `${bounds.lamin.toFixed(1)},${bounds.lomin.toFixed(1)},${bounds.lamax.toFixed(1)},${bounds.lomax.toFixed(1)}`;
      lastBoundsRef.current = boundsKey;

      const response = await fetchAllAircraft(bounds);

      if (response.error) {
        setError(response.error);
      } else {
        setAircraft(response.aircraft);
        setConnected(true);
      }
      lastFetchAtRef.current = Date.now();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch aircraft";
      setError(message);
      setConnected(false);
    } finally {
      setLoading(false);
      isPollingRef.current = false;
    }
  }, [cameraPosition, setAircraft, setConnected, setError, setLoading]);

  // Effect for initial fetch and polling
  useEffect(() => {
    if (!aircraftLayerVisible) {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      if (cleanupIntervalRef.current) {
        clearInterval(cleanupIntervalRef.current);
        cleanupIntervalRef.current = null;
      }
      clearAircraft();
      setConnected(false);
      disconnectAircraftSocket();
      return;
    }

    void connectAircraftSocket();
    void fetchAircraft();

    pollIntervalRef.current = setInterval(() => {
      if (!isAircraftSocketConnected()) {
        void fetchAircraft();
      }
    }, POLL_INTERVAL_MS);

    cleanupIntervalRef.current = setInterval(() => {
      cleanupStaleAircraft(STALE_THRESHOLD_MS);
    }, CLEANUP_INTERVAL_MS);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      if (cleanupIntervalRef.current) {
        clearInterval(cleanupIntervalRef.current);
        cleanupIntervalRef.current = null;
      }
      disconnectAircraftSocket();
    };
  }, [aircraftLayerVisible, clearAircraft, cleanupStaleAircraft, fetchAircraft, setConnected]);

  // Refetch when camera moves significantly
  useEffect(() => {
    if (!aircraftLayerVisible || !cameraPosition) return;
    if (isAircraftSocketConnected()) return;

    if (Date.now() - lastFetchAtRef.current < CAMERA_REFETCH_DEBOUNCE_MS) {
      return;
    }

    const bounds = getBoundsFromCamera(
      cameraPosition.latitude,
      cameraPosition.longitude,
      cameraPosition.altitude,
    );
    const boundsKey = `${bounds.lamin.toFixed(1)},${bounds.lomin.toFixed(1)},${bounds.lamax.toFixed(1)},${bounds.lomax.toFixed(1)}`;

    // If bounds changed significantly, refetch
    if (lastBoundsRef.current && lastBoundsRef.current !== boundsKey) {
      void fetchAircraft();
    }
  }, [aircraftLayerVisible, cameraPosition, fetchAircraft]);

  const refetch = useCallback(() => {
    if (aircraftLayerVisible) {
      void fetchAircraft();
    }
  }, [aircraftLayerVisible, fetchAircraft]);

  return { refetch };
}
