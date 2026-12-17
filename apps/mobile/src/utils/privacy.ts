/**
 * Privacy-preserving coordinate rounding before persisting approximate user/listing coordinates.
 * Snaps coordinates to ~250m grid cells so exact household coordinates are never stored in public columns.
 */
export function snapToApproximateGrid(lat: number, lng: number): {
  latitude: number;
  longitude: number;
} {
  const step = 0.0022; // ~245 meters at equator
  return {
    latitude: Math.round(lat / step) * step,
    longitude: Math.round(lng / step) * step,
  };
}

export function formatApproximateDistance(meters?: number | null): string {
  if (meters === null || meters === undefined || Number.isNaN(meters)) {
    return "Approximate distance unavailable";
  }
  if (meters < 200) return "< 200 m away";
  if (meters < 1000) {
    const rounded = Math.round(meters / 50) * 50;
    return `~${rounded} m away`;
  }
  return `~${(meters / 1000).toFixed(1)} km away`;
}
