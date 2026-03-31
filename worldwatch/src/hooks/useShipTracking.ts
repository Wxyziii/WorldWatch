"use client";

import { useCallback, useEffect, useRef } from "react";
import { fetchPorts, fetchAllShips } from "@/services/ships.api";
import {
  connectShipsSocket,
  disconnectShipsSocket,
  isShipsSocketConnected,
} from "@/services/websocket";
import { useLayerStore } from "@/stores/useLayerStore";
import { useShipStore } from "@/stores/useShipStore";

const POLL_INTERVAL_MS = 30_000;
const PORT_REFRESH_MS = 120_000;

export function useShipTracking() {
  const shipsVisible = useLayerStore((s) => s.layers.ships.visible);
  const infrastructureVisible = useLayerStore((s) => s.layers.infrastructure.visible);
  const setShips = useShipStore((s) => s.setShips);
  const setPorts = useShipStore((s) => s.setPorts);
  const setConnected = useShipStore((s) => s.setConnected);
  const setError = useShipStore((s) => s.setError);

  const shipPollRef = useRef<NodeJS.Timeout | null>(null);
  const portPollRef = useRef<NodeJS.Timeout | null>(null);

  const loadShips = useCallback(async () => {
    try {
      const response = await fetchAllShips();
      setShips(response.ships);
      setConnected(true);
      setError(null);
    } catch (error) {
      setConnected(false);
      setError(error instanceof Error ? error.message : "Failed to fetch ships");
    }
  }, [setConnected, setError, setShips]);

  const loadPorts = useCallback(async () => {
    try {
      const response = await fetchPorts();
      setPorts(response.ports);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to fetch ports");
    }
  }, [setError, setPorts]);

  useEffect(() => {
    if (!shipsVisible) {
      if (shipPollRef.current) {
        clearInterval(shipPollRef.current);
        shipPollRef.current = null;
      }
      setConnected(false);
      disconnectShipsSocket();
      return;
    }

    void connectShipsSocket();
    void loadShips();

    shipPollRef.current = setInterval(() => {
      if (!isShipsSocketConnected()) {
        void loadShips();
      }
    }, POLL_INTERVAL_MS);

    return () => {
      if (shipPollRef.current) {
        clearInterval(shipPollRef.current);
        shipPollRef.current = null;
      }
      disconnectShipsSocket();
    };
  }, [loadShips, setConnected, shipsVisible]);

  useEffect(() => {
    if (!infrastructureVisible && !shipsVisible) {
      if (portPollRef.current) {
        clearInterval(portPollRef.current);
        portPollRef.current = null;
      }
      return;
    }

    void loadPorts();
    portPollRef.current = setInterval(() => {
      void loadPorts();
    }, PORT_REFRESH_MS);

    return () => {
      if (portPollRef.current) {
        clearInterval(portPollRef.current);
        portPollRef.current = null;
      }
    };
  }, [infrastructureVisible, loadPorts, shipsVisible]);
}
