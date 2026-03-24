export function formatLatitude(latitude: number): string {
  const direction = latitude >= 0 ? "N" : "S";
  return `${Math.abs(latitude).toFixed(5)}° ${direction}`;
}

export function formatLongitude(longitude: number): string {
  const direction = longitude >= 0 ? "E" : "W";
  return `${Math.abs(longitude).toFixed(5)}° ${direction}`;
}

export function formatAltitude(altitudeMeters: number): string {
  if (Math.abs(altitudeMeters) >= 1000) {
    return `${(altitudeMeters / 1000).toFixed(2)} km`;
  }
  return `${altitudeMeters.toFixed(1)} m`;
}

export function formatCoordinatePair(
  latitude: number,
  longitude: number,
  altitudeMeters?: number,
): string {
  const base = `${formatLatitude(latitude)}, ${formatLongitude(longitude)}`;
  if (typeof altitudeMeters === "number") {
    return `${base}, ${formatAltitude(altitudeMeters)}`;
  }
  return base;
}

