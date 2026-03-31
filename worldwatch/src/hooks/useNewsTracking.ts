"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  connectNewsSocket,
  connectConflictsSocket,
  disconnectNewsSocket,
  disconnectConflictsSocket,
  isNewsSocketConnected,
  isConflictsSocketConnected,
} from "@/services/websocket";
import {
  fetchConflicts,
  fetchHotspots,
  fetchNews,
  fetchNewsClusters,
} from "@/services/news.api";
import { useLayerStore } from "@/stores/useLayerStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";
import { useGlobeStore } from "@/stores/useGlobeStore";

const POLL_INTERVAL_MS = 60_000;
const HOTSPOT_REFRESH_MS = 120_000;
const CLUSTER_REFRESH_MS = 45_000;

export function useNewsTracking() {
  const newsVisible = useLayerStore((s) => s.layers.newsConflicts.visible);
  const cameraPosition = useGlobeStore((s) => s.cameraPosition);
  const setEvents = useNewsEventStore((s) => s.setEvents);
  const setConflicts = useNewsEventStore((s) => s.setConflicts);
  const setHotspots = useNewsEventStore((s) => s.setHotspots);
  const setClusters = useNewsEventStore((s) => s.setClusters);
  const setConnected = useNewsEventStore((s) => s.setConnected);
  const setLoading = useNewsEventStore((s) => s.setLoading);
  const setError = useNewsEventStore((s) => s.setError);

  const pollRef = useRef<NodeJS.Timeout | null>(null);
  const hotspotRef = useRef<NodeJS.Timeout | null>(null);
  const clusterRef = useRef<NodeJS.Timeout | null>(null);

  const estimateZoom = useCallback((): number => {
    if (!cameraPosition) return 4;
    const altitude = cameraPosition.altitude;
    if (altitude > 8_000_000) return 2;
    if (altitude > 4_000_000) return 3;
    if (altitude > 2_000_000) return 4;
    if (altitude > 1_000_000) return 5;
    if (altitude > 400_000) return 7;
    if (altitude > 150_000) return 9;
    if (altitude > 60_000) return 11;
    return 13;
  }, [cameraPosition]);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [news, conflicts, hotspots, clusters] = await Promise.all([
        fetchNews(),
        fetchConflicts(),
        fetchHotspots(),
        fetchNewsClusters(estimateZoom()),
      ]);
      setEvents(news.events);
      setConflicts(conflicts.events);
      setHotspots(hotspots.hotspots);
      setClusters(clusters.clusters);
      setConnected(true);
      setError(null);
    } catch (error) {
      setConnected(false);
      setError(error instanceof Error ? error.message : "Failed to fetch news/conflicts");
    } finally {
      setLoading(false);
    }
  }, [estimateZoom, setClusters, setConflicts, setConnected, setError, setEvents, setHotspots, setLoading]);

  useEffect(() => {
    if (!newsVisible) {
      if (pollRef.current) clearInterval(pollRef.current);
      if (hotspotRef.current) clearInterval(hotspotRef.current);
      if (clusterRef.current) clearInterval(clusterRef.current);
      pollRef.current = null;
      hotspotRef.current = null;
      clusterRef.current = null;
      disconnectNewsSocket();
      disconnectConflictsSocket();
      setConnected(false);
      return;
    }

    void connectNewsSocket();
    void connectConflictsSocket();
    void loadAll();

    pollRef.current = setInterval(() => {
      if (!isNewsSocketConnected()) {
        void fetchNews().then((result) => {
          setEvents(result.events);
          setConnected(true);
        }).catch((error: unknown) => {
          setError(error instanceof Error ? error.message : "Failed to fetch news");
          setConnected(false);
        });
      }
      if (!isConflictsSocketConnected()) {
        void fetchConflicts().then((result) => {
          setConflicts(result.events);
        }).catch((error: unknown) => {
          setError(error instanceof Error ? error.message : "Failed to fetch conflicts");
        });
      }
    }, POLL_INTERVAL_MS);

    hotspotRef.current = setInterval(() => {
      void fetchHotspots().then((result) => setHotspots(result.hotspots)).catch((error: unknown) => {
        setError(error instanceof Error ? error.message : "Failed to fetch hotspots");
      });
    }, HOTSPOT_REFRESH_MS);

    clusterRef.current = setInterval(() => {
      void fetchNewsClusters(estimateZoom()).then((result) => setClusters(result.clusters)).catch((error: unknown) => {
        setError(error instanceof Error ? error.message : "Failed to fetch clusters");
      });
    }, CLUSTER_REFRESH_MS);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      if (hotspotRef.current) clearInterval(hotspotRef.current);
      if (clusterRef.current) clearInterval(clusterRef.current);
      pollRef.current = null;
      hotspotRef.current = null;
      clusterRef.current = null;
      disconnectNewsSocket();
      disconnectConflictsSocket();
    };
  }, [
    estimateZoom,
    loadAll,
    newsVisible,
    setClusters,
    setConflicts,
    setConnected,
    setError,
    setEvents,
    setHotspots,
  ]);
}
