import { useCallback, useState } from "react";
import * as Location from "expo-location";
import { useAppStore } from "@/stores/appStore";
import { snapToApproximateGrid } from "@/utils/privacy";

export interface ResolvedCoordinates {
  latitude: number;
  longitude: number;
  source: "gps" | "manual";
  label: string;
}

export function useLocationResolver() {
  const manualLocation = useAppStore((s) => s.manualLocation);
  const setManualLocation = useAppStore((s) => s.setManualLocation);
  const [permissionStatus, setPermissionStatus] = useState<
    "undetermined" | "granted" | "denied"
  >("undetermined");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestApproximateGps = useCallback(async (): Promise<ResolvedCoordinates | null> => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setPermissionStatus("denied");
        setError("Location permission denied. Select or enter your neighborhood manually.");
        return null;
      }
      setPermissionStatus("granted");
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const snapped = snapToApproximateGrid(
        pos.coords.latitude,
        pos.coords.longitude
      );
      return {
        latitude: snapped.latitude,
        longitude: snapped.longitude,
        source: "gps",
        label: "Current approximate area",
      };
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read GPS location. Use manual neighborhood selection."
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const setManualArea = useCallback(
    (lat: number, lng: number, label: string) => {
      const snapped = snapToApproximateGrid(lat, lng);
      setManualLocation({
        latitude: snapped.latitude,
        longitude: snapped.longitude,
        label,
      });
      setError(null);
    },
    [setManualLocation]
  );

  return {
    manualLocation,
    permissionStatus,
    loading,
    error,
    requestApproximateGps,
    setManualArea,
  };
}
