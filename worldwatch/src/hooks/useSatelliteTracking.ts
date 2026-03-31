"use client";

import { useCallback, useEffect, useRef } from "react";
import { useLayerStore } from "@/stores/useLayerStore";
import { useSatelliteStore } from "@/stores/useSatelliteStore";
import { fetchSatelliteOrbit, fetchSatellites } from "@/services/satellites.api";

const SATELLITE_POLL_INTERVAL_MS = 60_000;

export function useSatelliteTracking() {
  const satellitesVisible = useLayerStore((s) => s.layers.satellites.visible);
  const trackedSatelliteId = useSatelliteStore((s) => s.trackedSatelliteId);
  const setSatellites = useSatelliteStore((s) => s.setSatellites);
  const setOrbit = useSatelliteStore((s) => s.setOrbit);
  const setCoverage = useSatelliteStore((s) => s.setCoverage);
  const setLoading = useSatelliteStore((s) => s.setLoading);
  const setError = useSatelliteStore((s) => s.setError);

  const pollRef = useRef<NodeJS.Timeout | null>(null);

  const loadSatellites = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetchSatellites();
      setSatellites(response.satellites);
      setError(null);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to fetch satellites");
    } finally {
      setLoading(false);
    }
  }, [setError, setLoading, setSatellites]);

  const loadOrbit = useCallback(
    async (satelliteId: string) => {
      try {
        const response = await fetchSatelliteOrbit(satelliteId);
        setOrbit(satelliteId, response.orbit);
        setCoverage(satelliteId, response.coverage);
      } catch (error) {
        setError(error instanceof Error ? error.message : "Failed to fetch orbit path");
      }
    },
    [setCoverage, setError, setOrbit],
  );

  useEffect(() => {
    if (!satellitesVisible) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }

    void loadSatellites();
    pollRef.current = setInterval(() => {
      void loadSatellites();
    }, SATELLITE_POLL_INTERVAL_MS);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [loadSatellites, satellitesVisible]);

  useEffect(() => {
    if (!satellitesVisible || !trackedSatelliteId) {
      return;
    }
    void loadOrbit(trackedSatelliteId);
  }, [loadOrbit, satellitesVisible, trackedSatelliteId]);
}
