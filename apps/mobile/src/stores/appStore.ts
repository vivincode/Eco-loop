import { create } from "zustand";
import {
  PickupPreference,
  SearchRadiusMeters,
} from "@/types/domain";
import { DEFAULT_MUNICIPALITY } from "@/services/supabase";

export interface ManualLocation {
  latitude: number;
  longitude: number;
  label: string;
}

interface AppUIState {
  isOnline: boolean;
  hasSeenOnboarding: boolean;
  municipalityCode: string;
  searchRadiusMeters: SearchRadiusMeters;
  manualLocation: ManualLocation | null;
  preferredPickup: PickupPreference;
  setOnline: (online: boolean) => void;
  setHasSeenOnboarding: (seen: boolean) => void;
  setMunicipalityCode: (code: string) => void;
  setSearchRadiusMeters: (radius: SearchRadiusMeters) => void;
  setManualLocation: (loc: ManualLocation | null) => void;
  setPreferredPickup: (pref: PickupPreference) => void;
}

export const useAppStore = create<AppUIState>((set) => ({
  isOnline: true,
  hasSeenOnboarding: false,
  municipalityCode: DEFAULT_MUNICIPALITY,
  searchRadiusMeters: 2000,
  manualLocation: null,
  preferredPickup: "APARTMENT_GATE",
  setOnline: (isOnline) => set({ isOnline }),
  setHasSeenOnboarding: (hasSeenOnboarding) => set({ hasSeenOnboarding }),
  setMunicipalityCode: (municipalityCode) => set({ municipalityCode }),
  setSearchRadiusMeters: (searchRadiusMeters) => set({ searchRadiusMeters }),
  setManualLocation: (manualLocation) => set({ manualLocation }),
  setPreferredPickup: (preferredPickup) => set({ preferredPickup }),
}));
