"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  computeAchievements,
  createInitialEcoLoopState,
} from "@/data/mockData";
import { runSimulatedClassification } from "@/lib/mockClassifier";
import {
  AchievementBadge,
  EcoLoopState,
  InNeedOrgType,
  KarmaTransaction,
  ListingCategory,
  MarketplaceListing,
  ScanResult,
  UserProfile,
} from "@/types/ecoloop";

const STORAGE_KEY = "ecoloop_expo_prototype_v1";

interface CreateListingInput {
  title: string;
  description: string;
  category: ListingCategory;
  condition: string;
  quantity: string;
  imageUrl: string;
  pickupLandmark: string;
  pickupWindow: string;
  ecoKarmaValue: number;
  fromScanId?: string;
  tags?: string[];
}

interface CreateInNeedInput {
  title: string;
  orgName: string;
  orgType: InNeedOrgType;
  description: string;
  category: ListingCategory;
  quantityNeeded: number;
  urgency: "Urgent" | "This Week" | "Ongoing";
  neighborhood: string;
}

interface DemoChecklistStatus {
  scannedCardboard: boolean;
  publishedFromScan: boolean;
  neighborClaimed: boolean;
  pickupConfirmed: boolean;
}

interface EcoLoopContextValue {
  state: EcoLoopState;
  hydrated: boolean;
  backendConnected: boolean;
  totalKarma: number;
  spentKarma: number;
  availableKarma: number;
  totalCo2SavedKg: number;
  totalWeightDivertedKg: number;
  achievements: AchievementBadge[];
  activeScan: ScanResult | null;
  draftScan: ScanResult | null;
  demoChecklist: DemoChecklistStatus;
  toastMessage: string | null;
  dismissToast: () => void;
  showToast: (msg: string) => void;
  performScan: (options: {
    sampleId?: string;
    fileName?: string;
    customImageUrl?: string;
  }) => ScanResult;
  setActiveScanId: (scanId: string | null) => void;
  logSortAction: (scanId: string) => boolean;
  startListingFromScan: (scanId: string) => void;
  clearDraftScan: () => void;
  createListing: (input: CreateListingInput) => MarketplaceListing;
  claimListing: (listingId: string, pickupSlot?: string) => void;
  simulateNeighborClaim: (listingId: string) => void;
  confirmPickup: (listingId: string) => boolean;
  createInNeedRequest: (input: CreateInNeedInput) => void;
  pledgeListingToRequest: (requestId: string, listingId: string) => boolean;
  redeemReward: (rewardId: string) => boolean;
  updateUser: (partial: Partial<UserProfile>) => void;
  authenticateSession: (payload: {
    action: "login" | "signup" | "demo" | "logout";
    name?: string;
    email?: string;
    neighborhood?: string;
    password?: string;
  }) => Promise<boolean>;
  toggleDemoBanner: (open?: boolean) => void;
  resetDemoData: () => void;
}

const EcoLoopContext = createContext<EcoLoopContextValue | null>(null);

async function apiJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function EcoLoopProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<EcoLoopState>(() =>
    createInitialEcoLoopState()
  );
  const [hydrated, setHydrated] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const serverState = await apiJson<EcoLoopState>("/api/state");
      if (
        active &&
        serverState &&
        serverState.user &&
        Array.isArray(serverState.listings)
      ) {
        setState(serverState);
        setBackendConnected(true);
        setHydrated(true);
        return;
      }

      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (active && raw) {
          const parsed = JSON.parse(raw) as EcoLoopState;
          if (parsed && parsed.user && Array.isArray(parsed.listings)) {
            setState(parsed);
          }
        }
      } catch {
        // Ignore storage errors.
      } finally {
        if (active) setHydrated(true);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors.
    }
  }, [state, hydrated]);

  const appendKarmaTransactionOnce = useCallback(
    (
      prev: EcoLoopState,
      tx: Omit<KarmaTransaction, "id" | "timestamp">
    ): { nextTransactions: KarmaTransaction[]; awarded: boolean } => {
      if (prev.karmaTransactions.some((t) => t.actionKey === tx.actionKey)) {
        return { nextTransactions: prev.karmaTransactions, awarded: false };
      }
      const created: KarmaTransaction = {
        ...tx,
        id: `kt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      };
      return {
        nextTransactions: [created, ...prev.karmaTransactions],
        awarded: true,
      };
    },
    []
  );

  const performScan = useCallback(
    (options: {
      sampleId?: string;
      fileName?: string;
      customImageUrl?: string;
    }) => {
      const result = runSimulatedClassification(options);
      setState((prev) => ({
        ...prev,
        scans: [result, ...prev.scans].slice(0, 25),
        activeScanId: result.id,
      }));

      void apiJson<{ scan: ScanResult; engine: string }>("/api/scan", {
        method: "POST",
        body: JSON.stringify({
          clientId: result.id,
          sampleId: options.sampleId,
          fileName: options.fileName,
          customImageUrl: options.customImageUrl,
        }),
      }).then((resp) => {
        if (resp?.scan) {
          setBackendConnected(true);
          setState((prev) => ({
            ...prev,
            scans: prev.scans.map((s) => (s.id === result.id ? resp.scan : s)),
          }));
        }
      });

      return result;
    },
    []
  );

  const setActiveScanId = useCallback((scanId: string | null) => {
    setState((prev) => ({ ...prev, activeScanId: scanId }));
    void apiJson<EcoLoopState>("/api/state", {
      method: "PATCH",
      body: JSON.stringify({ activeScanId: scanId }),
    });
  }, []);

  const logSortAction = useCallback(
    (scanId: string) => {
      let didAward = false;
      setState((prev) => {
        const scan = prev.scans.find((s) => s.id === scanId);
        if (!scan) return prev;
        const { nextTransactions, awarded } = appendKarmaTransactionOnce(prev, {
          actionKey: `sort-${scanId}`,
          type: "Segregation",
          title: `Sorted ${scan.itemName} (${scan.category})`,
          points: 15,
          co2SavedKg: Number((scan.co2SavedKg * 0.4).toFixed(2)),
          weightDivertedKg: scan.weightKg,
        });
        didAward = awarded;
        return {
          ...prev,
          scans: prev.scans.map((s) =>
            s.id === scanId ? { ...s, sortLogged: true } : s
          ),
          karmaTransactions: nextTransactions,
        };
      });
      if (didAward) {
        showToast("+15 Eco-Karma earned for clean segregation!");
      } else {
        showToast("Sort already logged for this scan.");
      }

      void apiJson<{ awarded: boolean; state: EcoLoopState }>(
        `/api/scans/${encodeURIComponent(scanId)}/sort`,
        { method: "POST" }
      ).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });

      return didAward;
    },
    [appendKarmaTransactionOnce, showToast]
  );

  const startListingFromScan = useCallback((scanId: string) => {
    setState((prev) => ({
      ...prev,
      draftListingFromScanId: scanId,
      activeScanId: scanId,
    }));
    void apiJson<EcoLoopState>("/api/state", {
      method: "PATCH",
      body: JSON.stringify({
        draftListingFromScanId: scanId,
        activeScanId: scanId,
      }),
    });
  }, []);

  const clearDraftScan = useCallback(() => {
    setState((prev) => ({ ...prev, draftListingFromScanId: null }));
    void apiJson<EcoLoopState>("/api/state", {
      method: "PATCH",
      body: JSON.stringify({ draftListingFromScanId: null }),
    });
  }, []);

  const createListing = useCallback(
    (input: CreateListingInput): MarketplaceListing => {
      const newListing: MarketplaceListing = {
        id: `listing-${Date.now().toString(36)}`,
        title: input.title,
        description: input.description,
        category: input.category,
        condition: input.condition,
        quantity: input.quantity,
        imageUrl: input.imageUrl,
        ownerId: state.user.id,
        ownerName: state.user.name,
        ownerNeighborhood: state.user.neighborhood,
        distanceKm: 0.1,
        pickupLandmark: input.pickupLandmark,
        pickupWindow: input.pickupWindow,
        status: "Available",
        ecoKarmaValue: input.ecoKarmaValue,
        createdAt: new Date().toISOString(),
        fromScanId: input.fromScanId,
        tags: input.tags ?? ["Neighbor Reuse", "Verified Clean"],
      };

      setState((prev) => ({
        ...prev,
        listings: [newListing, ...prev.listings],
        draftListingFromScanId: null,
        scans: input.fromScanId
          ? prev.scans.map((s) =>
              s.id === input.fromScanId ? { ...s, listedForReuse: true } : s
            )
          : prev.scans,
      }));
      showToast("Listing published to Explore Nearby!");

      void apiJson<{ listing: MarketplaceListing; state: EcoLoopState }>(
        "/api/listings",
        {
          method: "POST",
          body: JSON.stringify({
            clientId: newListing.id,
            ...input,
          }),
        }
      ).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });

      return newListing;
    },
    [state.user.id, state.user.name, state.user.neighborhood, showToast]
  );

  const claimListing = useCallback(
    (listingId: string, pickupSlot?: string) => {
      setState((prev) => ({
        ...prev,
        listings: prev.listings.map((item) => {
          if (item.id !== listingId || item.status !== "Available") return item;
          return {
            ...item,
            status: "Claimed",
            claimedById: prev.user.id,
            claimedByName: prev.user.name,
            claimedAt: new Date().toISOString(),
            pickupSlot: pickupSlot || item.pickupWindow,
            pickupCode: String(Math.floor(1000 + Math.random() * 9000)),
          };
        }),
      }));
      showToast("Item claimed! Coordinate pickup timing below.");

      void apiJson<{ state: EcoLoopState }>(
        `/api/listings/${encodeURIComponent(listingId)}/claim`,
        {
          method: "POST",
          body: JSON.stringify({ pickupSlot, simulateNeighbor: false }),
        }
      ).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });
    },
    [showToast]
  );

  const simulateNeighborClaim = useCallback(
    (listingId: string) => {
      setState((prev) => ({
        ...prev,
        listings: prev.listings.map((item) => {
          if (item.id !== listingId || item.status !== "Available") return item;
          return {
            ...item,
            status: "Claimed",
            claimedById: "neighbor-maya",
            claimedByName: "Maya Lin (0.4 km away)",
            claimedAt: new Date().toISOString(),
            pickupSlot: "Today, 5:30 PM – 6:30 PM",
            pickupCode: "7392",
          };
        }),
      }));
      showToast("Neighbor Maya Lin just claimed your listing!");

      void apiJson<{ state: EcoLoopState }>(
        `/api/listings/${encodeURIComponent(listingId)}/claim`,
        {
          method: "POST",
          body: JSON.stringify({ simulateNeighbor: true }),
        }
      ).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });
    },
    [showToast]
  );

  const confirmPickup = useCallback(
    (listingId: string) => {
      let awardedPoints = 0;
      setState((prev) => {
        const target = prev.listings.find((l) => l.id === listingId);
        if (!target || target.status === "Picked Up") return prev;

        const { nextTransactions, awarded } = appendKarmaTransactionOnce(prev, {
          actionKey: `pickup-${listingId}`,
          type: "Reuse Handoff",
          title: `Completed reuse pickup: ${target.title}`,
          points: target.ecoKarmaValue,
          co2SavedKg: 1.45,
          weightDivertedKg: 0.65,
        });

        if (awarded) {
          awardedPoints = target.ecoKarmaValue;
        }

        return {
          ...prev,
          listings: prev.listings.map((item) =>
            item.id === listingId
              ? {
                  ...item,
                  status: "Picked Up",
                  pickupConfirmedAt: new Date().toISOString(),
                }
              : item
          ),
          karmaTransactions: nextTransactions,
        };
      });

      if (awardedPoints > 0) {
        showToast(
          `Pickup confirmed! +${awardedPoints} Eco-Karma & 1.45 kg CO2 saved.`
        );
      } else {
        showToast("Pickup already confirmed for this item.");
      }

      void apiJson<{ state: EcoLoopState }>(
        `/api/listings/${encodeURIComponent(listingId)}/confirm-pickup`,
        { method: "POST" }
      ).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });

      return awardedPoints > 0;
    },
    [appendKarmaTransactionOnce, showToast]
  );

  const createInNeedRequest = useCallback(
    (input: CreateInNeedInput) => {
      const clientId = `need-${Date.now().toString(36)}`;
      const req = {
        id: clientId,
        title: input.title,
        orgName: input.orgName,
        orgType: input.orgType,
        description: input.description,
        category: input.category,
        quantityNeeded: input.quantityNeeded,
        quantityFulfilled: 0,
        distanceKm: 0.2,
        urgency: input.urgency,
        neighborhood: input.neighborhood,
        createdAt: new Date().toISOString(),
        keywords: input.title
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 2),
        pledgedListingIds: [],
      };
      setState((prev) => ({
        ...prev,
        inNeedRequests: [req, ...prev.inNeedRequests],
      }));
      showToast("Community request posted to In Need Board.");

      void apiJson<{ state: EcoLoopState }>("/api/in-need", {
        method: "POST",
        body: JSON.stringify({ clientId, ...input }),
      }).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });
    },
    [showToast]
  );

  const pledgeListingToRequest = useCallback(
    (requestId: string, listingId: string) => {
      let didPledge = false;
      setState((prev) => {
        const req = prev.inNeedRequests.find((r) => r.id === requestId);
        const listing = prev.listings.find((l) => l.id === listingId);
        if (!req || !listing) return prev;
        if (req.pledgedListingIds.includes(listingId)) return prev;

        const { nextTransactions } = appendKarmaTransactionOnce(prev, {
          actionKey: `inneed-${requestId}-${listingId}`,
          type: "In-Need Fulfillment",
          title: `Matched "${listing.title}" to ${req.orgName}`,
          points: 35,
          co2SavedKg: 1.1,
          weightDivertedKg: 0.5,
        });

        didPledge = true;
        return {
          ...prev,
          inNeedRequests: prev.inNeedRequests.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  quantityFulfilled: Math.min(
                    r.quantityNeeded,
                    r.quantityFulfilled + 1
                  ),
                  pledgedListingIds: [...r.pledgedListingIds, listingId],
                }
              : r
          ),
          karmaTransactions: nextTransactions,
        };
      });

      if (didPledge) {
        showToast("Matched item to community request! +35 Eco-Karma earned.");
      } else {
        showToast("This listing is already matched to that request.");
      }

      void apiJson<{ state: EcoLoopState }>(
        `/api/in-need/${encodeURIComponent(requestId)}/pledge`,
        {
          method: "POST",
          body: JSON.stringify({ listingId }),
        }
      ).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });

      return didPledge;
    },
    [appendKarmaTransactionOnce, showToast]
  );

  const redeemReward = useCallback(
    (rewardId: string) => {
      let success = false;
      setState((prev) => {
        const total = prev.karmaTransactions.reduce((a, t) => a + t.points, 0);
        const spent = prev.rewards
          .filter((r) => r.redeemed)
          .reduce((a, r) => a + r.costKarma, 0);
        const avail = total - spent;
        const target = prev.rewards.find((r) => r.id === rewardId);
        if (!target || target.redeemed || avail < target.costKarma) {
          return prev;
        }
        success = true;
        return {
          ...prev,
          rewards: prev.rewards.map((r) =>
            r.id === rewardId
              ? {
                  ...r,
                  redeemed: true,
                  redeemedCode: `ECO-${Math.random()
                    .toString(36)
                    .slice(2, 7)
                    .toUpperCase()}`,
                }
              : r
          ),
        };
      });
      if (success) {
        showToast("Reward unlocked! Show your code at the Expo booth.");
      } else {
        showToast("Not enough available Eco-Karma or already redeemed.");
      }

      void apiJson<{ state: EcoLoopState }>(
        `/api/rewards/${encodeURIComponent(rewardId)}/redeem`,
        { method: "POST" }
      ).then((resp) => {
        if (resp?.state) {
          setBackendConnected(true);
          setState(resp.state);
        }
      });

      return success;
    },
    [showToast]
  );

  const updateUser = useCallback(
    (partial: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        user: { ...prev.user, ...partial },
      }));
      showToast("Profile preferences updated.");

      void apiJson<EcoLoopState>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(partial),
      }).then((resp) => {
        if (resp?.user) {
          setBackendConnected(true);
          setState(resp);
        }
      });
    },
    [showToast]
  );

  const authenticateSession = useCallback(
    async (payload: {
      action: "login" | "signup" | "demo" | "logout";
      name?: string;
      email?: string;
      neighborhood?: string;
      password?: string;
    }) => {
      const resp = await apiJson<EcoLoopState>("/api/auth", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (resp?.user) {
        setBackendConnected(true);
        setState(resp);
        return true;
      }
      return false;
    },
    []
  );

  const toggleDemoBanner = useCallback((open?: boolean) => {
    setState((prev) => {
      const nextOpen =
        typeof open === "boolean" ? open : !prev.demoModeBannerOpen;
      void apiJson<EcoLoopState>("/api/state", {
        method: "PATCH",
        body: JSON.stringify({ demoModeBannerOpen: nextOpen }),
      });
      return {
        ...prev,
        demoModeBannerOpen: nextOpen,
      };
    });
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialEcoLoopState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors.
    }
    showToast("Demo data reset to pristine initial state.");

    void apiJson<{ ok: boolean; state: EcoLoopState }>("/api/demo/reset", {
      method: "POST",
    }).then((resp) => {
      if (resp?.state) {
        setBackendConnected(true);
        setState(resp.state);
      }
    });
  }, [showToast]);

  const totalKarma = useMemo(
    () => state.karmaTransactions.reduce((acc, t) => acc + t.points, 0),
    [state.karmaTransactions]
  );

  const spentKarma = useMemo(
    () =>
      state.rewards
        .filter((r) => r.redeemed)
        .reduce((acc, r) => acc + r.costKarma, 0),
    [state.rewards]
  );

  const availableKarma = Math.max(0, totalKarma - spentKarma);

  const totalCo2SavedKg = useMemo(
    () =>
      Number(
        state.karmaTransactions
          .reduce((acc, t) => acc + t.co2SavedKg, 0)
          .toFixed(2)
      ),
    [state.karmaTransactions]
  );

  const totalWeightDivertedKg = useMemo(
    () =>
      Number(
        state.karmaTransactions
          .reduce((acc, t) => acc + t.weightDivertedKg, 0)
          .toFixed(2)
      ),
    [state.karmaTransactions]
  );

  const achievements = useMemo(() => computeAchievements(state), [state]);

  const activeScan = useMemo(() => {
    if (state.scans.length === 0) return null;
    return (
      state.scans.find((s) => s.id === state.activeScanId) ?? state.scans[0]
    );
  }, [state.scans, state.activeScanId]);

  const draftScan = useMemo(() => {
    if (!state.draftListingFromScanId) return null;
    return (
      state.scans.find((s) => s.id === state.draftListingFromScanId) ?? null
    );
  }, [state.scans, state.draftListingFromScanId]);

  const demoChecklist = useMemo<DemoChecklistStatus>(() => {
    const hasScan = state.scans.length > 0;
    const myNewListings = state.listings.filter(
      (l) => l.ownerId === state.user.id && l.id !== "listing-105"
    );
    const publishedFromScan =
      myNewListings.length > 0 || state.scans.some((s) => s.listedForReuse);
    const neighborClaimed = myNewListings.some(
      (l) => l.status === "Claimed" || l.status === "Picked Up"
    );
    const pickupConfirmed = myNewListings.some(
      (l) => l.status === "Picked Up"
    );
    return {
      scannedCardboard: hasScan,
      publishedFromScan,
      neighborClaimed,
      pickupConfirmed,
    };
  }, [state.scans, state.listings, state.user.id]);

  const value: EcoLoopContextValue = {
    state,
    hydrated,
    backendConnected,
    totalKarma,
    spentKarma,
    availableKarma,
    totalCo2SavedKg,
    totalWeightDivertedKg,
    achievements,
    activeScan,
    draftScan,
    demoChecklist,
    toastMessage,
    dismissToast,
    showToast,
    performScan,
    setActiveScanId,
    logSortAction,
    startListingFromScan,
    clearDraftScan,
    createListing,
    claimListing,
    simulateNeighborClaim,
    confirmPickup,
    createInNeedRequest,
    pledgeListingToRequest,
    redeemReward,
    updateUser,
    authenticateSession,
    toggleDemoBanner,
    resetDemoData,
  };

  return (
    <EcoLoopContext.Provider value={value}>{children}</EcoLoopContext.Provider>
  );
}

export function useEcoLoop() {
  const ctx = useContext(EcoLoopContext);
  if (!ctx) {
    throw new Error("useEcoLoop must be used inside EcoLoopProvider");
  }
  return ctx;
}
