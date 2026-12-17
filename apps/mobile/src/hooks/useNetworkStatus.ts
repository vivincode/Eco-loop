import { useEffect } from "react";
import NetInfo from "@react-native-community/netinfo";
import { useAppStore } from "@/stores/appStore";

export function useNetworkStatus() {
  const isOnline = useAppStore((s) => s.isOnline);
  const setOnline = useAppStore((s) => s.setOnline);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const reachable = state.isConnected !== false && state.isInternetReachable !== false;
      setOnline(reachable);
    });
    return () => unsubscribe();
  }, [setOnline]);

  return { isOnline };
}
