import type { EventCluster, NewsEvent } from "../types/news.types";

const MIN_CLUSTER_SIZE = 3;

const CELL_SIZE_BY_ZOOM: Record<number, number> = {
  0: 20,
  1: 15,
  2: 10,
  3: 5,
  4: 2.5,
  5: 1,
  6: 0.5,
  7: 0.25,
  8: 0.1,
  9: 0.05,
  10: 0.02,
  11: 0.01,
  12: 0.005,
  13: 0.002,
  14: 0.001,
  15: 0,
  16: 0,
};

interface GridCell {
  key: string;
  x: number;
  y: number;
  events: NewsEvent[];
}

export class ClusteringService {
  cluster(events: NewsEvent[], zoomLevel: number): EventCluster[] {
    const cellSize = this.getCellSizeForZoom(zoomLevel);
    if (cellSize <= 0) {
      return events.map((event) => ({
        id: `event-${event.id}`,
        center: [event.latitude, event.longitude],
        events: [event],
        count: 1,
      }));
    }

    const cells = this.partitionToGrid(events, cellSize);
    const mergedGroups = this.mergeDenseNeighborCells(cells);

    const clusters: EventCluster[] = [];
    for (const group of mergedGroups) {
      const groupedEvents = group.flatMap((cell) => cell.events);
      if (groupedEvents.length < MIN_CLUSTER_SIZE) {
        for (const event of groupedEvents) {
          clusters.push({
            id: `event-${event.id}`,
            center: [event.latitude, event.longitude],
            events: [event],
            count: 1,
          });
        }
        continue;
      }

      const center = this.computeCenter(groupedEvents);
      clusters.push({
        id: `cluster-${Math.abs(Math.round(center[0] * 1000))}-${Math.abs(Math.round(center[1] * 1000))}-${groupedEvents.length}`,
        center,
        events: groupedEvents,
        count: groupedEvents.length,
      });
    }

    return clusters;
  }

  private getCellSizeForZoom(zoom: number): number {
    if (zoom <= 0) return CELL_SIZE_BY_ZOOM[0];
    if (zoom >= 16) return 0;
    const floored = Math.floor(zoom);
    return CELL_SIZE_BY_ZOOM[floored] ?? 0;
  }

  private partitionToGrid(events: NewsEvent[], cellSize: number): Map<string, GridCell> {
    const cells = new Map<string, GridCell>();
    for (const event of events) {
      const x = Math.floor(event.longitude / cellSize);
      const y = Math.floor(event.latitude / cellSize);
      const key = `${x}:${y}`;
      const existing = cells.get(key);
      if (existing) {
        existing.events.push(event);
      } else {
        cells.set(key, { key, x, y, events: [event] });
      }
    }
    return cells;
  }

  private mergeDenseNeighborCells(cells: Map<string, GridCell>): GridCell[][] {
    const visited = new Set<string>();
    const groups: GridCell[][] = [];

    for (const cell of cells.values()) {
      if (visited.has(cell.key)) {
        continue;
      }

      const stack = [cell];
      const group: GridCell[] = [];
      visited.add(cell.key);

      while (stack.length > 0) {
        const current = stack.pop();
        if (!current) continue;
        group.push(current);

        for (let dx = -1; dx <= 1; dx += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            if (dx === 0 && dy === 0) continue;
            const neighborKey = `${current.x + dx}:${current.y + dy}`;
            if (visited.has(neighborKey)) continue;
            const neighbor = cells.get(neighborKey);
            if (!neighbor) continue;
            visited.add(neighborKey);
            stack.push(neighbor);
          }
        }
      }

      groups.push(group);
    }

    return groups;
  }

  private computeCenter(events: NewsEvent[]): [number, number] {
    const total = events.reduce(
      (acc, event) => {
        acc.lat += event.latitude;
        acc.lon += event.longitude;
        return acc;
      },
      { lat: 0, lon: 0 },
    );

    return [total.lat / events.length, total.lon / events.length];
  }
}
