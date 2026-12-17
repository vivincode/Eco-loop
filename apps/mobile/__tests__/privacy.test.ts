/// <reference types="jest" />

import {
  formatApproximateDistance,
  snapToApproximateGrid,
} from "@/utils/privacy";

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

describe("privacy utilities", () => {
  const GRID_STEP = 0.0022;

  describe("snapToApproximateGrid", () => {
    it("snaps latitude and longitude to exact 0.0022-degree grid multiples and is idempotent", () => {
      const rawLat = 12.9715987;
      const rawLng = 77.5945627;

      const snapped = snapToApproximateGrid(rawLat, rawLng);
      const resnapped = snapToApproximateGrid(
        snapped.latitude,
        snapped.longitude
      );

      expect(Math.abs(snapped.latitude / GRID_STEP - Math.round(snapped.latitude / GRID_STEP))).toBeLessThan(1e-9);
      expect(Math.abs(snapped.longitude / GRID_STEP - Math.round(snapped.longitude / GRID_STEP))).toBeLessThan(1e-9);
      expect(resnapped.latitude).toBeCloseTo(snapped.latitude, 12);
      expect(resnapped.longitude).toBeCloseTo(snapped.longitude, 12);
    });

    it("bounds per-axis offset to half a grid cell (~122m) and fuzzes boundary coordinates by ~100-250m", () => {
      // Choose a point offset by 0.45 * GRID_STEP from an exact grid node along both axes near the equator
      const baseIndexLat = 100;
      const baseIndexLng = 500;
      const rawLat = (baseIndexLat + 0.45) * GRID_STEP;
      const rawLng = (baseIndexLng + 0.45) * GRID_STEP;

      const snapped = snapToApproximateGrid(rawLat, rawLng);

      expect(Math.abs(snapped.latitude - rawLat)).toBeLessThanOrEqual(
        GRID_STEP / 2 + 1e-12
      );
      expect(Math.abs(snapped.longitude - rawLng)).toBeLessThanOrEqual(
        GRID_STEP / 2 + 1e-12
      );

      const fuzzMeters = haversineMeters(
        rawLat,
        rawLng,
        snapped.latitude,
        snapped.longitude
      );
      expect(fuzzMeters).toBeGreaterThanOrEqual(100);
      expect(fuzzMeters).toBeLessThanOrEqual(250);
    });

    it("handles negative hemisphere coordinates and zero origin cleanly", () => {
      const neg = snapToApproximateGrid(-33.86882, -151.20929);
      expect(neg.latitude).toBeLessThan(0);
      expect(neg.longitude).toBeLessThan(0);
      expect(Math.abs(neg.latitude - -33.86882)).toBeLessThanOrEqual(
        GRID_STEP / 2 + 1e-12
      );
      expect(Math.abs(neg.longitude - -151.20929)).toBeLessThanOrEqual(
        GRID_STEP / 2 + 1e-12
      );

      const origin = snapToApproximateGrid(0, 0);
      expect(origin.latitude).toBe(0);
      expect(origin.longitude).toBe(0);
    });
  });

  describe("formatApproximateDistance", () => {
    it("handles null, undefined, and NaN gracefully", () => {
      expect(formatApproximateDistance(null)).toBe(
        "Approximate distance unavailable"
      );
      expect(formatApproximateDistance(undefined)).toBe(
        "Approximate distance unavailable"
      );
      expect(formatApproximateDistance(Number.NaN)).toBe(
        "Approximate distance unavailable"
      );
    });

    it("masks close distances under 200m to protect exact household location", () => {
      expect(formatApproximateDistance(0)).toBe("< 200 m away");
      expect(formatApproximateDistance(42)).toBe("< 200 m away");
      expect(formatApproximateDistance(199)).toBe("< 200 m away");
    });

    it("rounds distances between 200m and 999m to nearest 50m", () => {
      expect(formatApproximateDistance(200)).toBe("~200 m away");
      expect(formatApproximateDistance(320)).toBe("~300 m away");
      expect(formatApproximateDistance(340)).toBe("~350 m away");
      expect(formatApproximateDistance(974)).toBe("~950 m away");
    });

    it("formats distances >= 1000m in kilometers with one decimal place", () => {
      expect(formatApproximateDistance(1000)).toBe("~1.0 km away");
      expect(formatApproximateDistance(1540)).toBe("~1.5 km away");
      expect(formatApproximateDistance(2480)).toBe("~2.5 km away");
    });
  });
});
